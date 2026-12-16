import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { prisma } from '../../src/config/prisma.js';
import { app, assertSafeTestDatabase, registerAndGetAgent, resetDatabase } from './helpers.js';

describe('TripSplit REST API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('Auth endpoints', () => {
    it('registers, gets current user, logs out, and logs back in via httpOnly cookie', async () => {
      const agent = request.agent(app);

      const regRes = await agent.post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'Password123',
        upiId: 'alice@okicici'
      });

      expect(regRes.status).toBe(201);
      expect(regRes.body.user.email).toBe('alice@example.com');
      expect(regRes.body.user.passwordHash).toBeUndefined();
      expect(regRes.headers['set-cookie']).toBeDefined();

      const meRes = await agent.get('/api/auth/me');
      expect(meRes.status).toBe(200);
      expect(meRes.body.user.name).toBe('Alice');

      const logoutRes = await agent.post('/api/auth/logout');
      expect(logoutRes.status).toBe(200);

      const meAfterLogout = await agent.get('/api/auth/me');
      expect(meAfterLogout.status).toBe(401);

      const loginRes = await agent.post('/api/auth/login').send({
        email: 'alice@example.com',
        password: 'Password123'
      });
      expect(loginRes.status).toBe(200);
      expect(loginRes.body.user.email).toBe('alice@example.com');
    });

    it('rejects duplicate email registration with 409', async () => {
      await registerAndGetAgent({
        name: 'Alice',
        email: 'dup@example.com',
        password: 'Password123'
      });

      const res = await request(app).post('/api/auth/register').send({
        name: 'Alice 2',
        email: 'dup@example.com',
        password: 'Password123'
      });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CONFLICT');
    });

    it('rejects registration with password under 8 characters with 400 and field details', async () => {
      const res = await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'shortpw@example.com',
        password: 'short'
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('8 characters');
    });
  });

  describe('Trips, Members, Stops, Expenses & Settlements', () => {
    it('creates a trip, joins by invite code, enforces owner permissions, creates expenses, and verifies settlement', async () => {
      const { agent: aliceAgent } = await registerAndGetAgent({
        name: 'Alice',
        email: 'a@test.com',
        password: 'Password123',
        upiId: 'alice@upi'
      });
      const { agent: bobAgent } = await registerAndGetAgent({
        name: 'Bob',
        email: 'b@test.com',
        password: 'Password123',
        upiId: 'bob@upi'
      });
      const { agent: charlieAgent } = await registerAndGetAgent({
        name: 'Charlie',
        email: 'c@test.com',
        password: 'Password123'
      });

      const tripRes = await aliceAgent.post('/api/trips').send({
        name: 'Coorg Weekend',
        startDate: '2026-05-01',
        endDate: '2026-05-04',
        currency: 'INR'
      });
      expect(tripRes.status).toBe(201);
      const trip = tripRes.body.trip;
      expect(trip.inviteCode).toBeTruthy();

      const joinBob = await bobAgent.post('/api/trips/join').send({
        inviteCode: trip.inviteCode
      });
      expect(joinBob.status).toBe(201);

      // Non-member Charlie cannot access trip
      const forbiddenRes = await charlieAgent.get(`/api/trips/${trip.id}`);
      expect(forbiddenRes.status).toBe(403);

      // Member Bob cannot delete trip (owner-only)
      const deleteByBob = await bobAgent.delete(`/api/trips/${trip.id}`);
      expect(deleteByBob.status).toBe(403);

      // Create stop
      const stopRes = await aliceAgent.post(`/api/trips/${trip.id}/stops`).send({
        name: 'Madikeri Homestay',
        lat: 12.4244,
        lng: 75.7382,
        arrivalAt: '2026-05-01T12:00:00Z',
        departureAt: '2026-05-03T10:00:00Z',
        travelMode: 'car'
      });
      expect(stopRes.status).toBe(201);
      const stopId = stopRes.body.stop.id;

      // Get members
      const membersRes = await aliceAgent.get(`/api/trips/${trip.id}/members`);
      expect(membersRes.status).toBe(200);
      const members = membersRes.body.members as Array<{ id: string; user: { name: string } }>;
      const mAlice = members.find((m) => m.user.name === 'Alice')!;
      const mBob = members.find((m) => m.user.name === 'Bob')!;

      // Create expense
      const expRes = await aliceAgent.post(`/api/trips/${trip.id}/expenses`).send({
        title: 'Homestay',
        amountPaise: 300000,
        category: 'hotel',
        date: '2026-05-01',
        stopId,
        splitMethod: 'EQUAL',
        payers: [{ memberId: mAlice.id, amountPaise: 300000 }],
        participantIds: [mAlice.id, mBob.id]
      });
      expect(expRes.status).toBe(201);

      // Check settlement plan
      const settleRes = await aliceAgent.get(`/api/trips/${trip.id}/settlements`);
      expect(settleRes.status).toBe(200);
      expect(settleRes.body.pendingTransfers).toHaveLength(1);
      expect(settleRes.body.pendingTransfers[0]).toMatchObject({
        fromMemberId: mBob.id,
        toMemberId: mAlice.id,
        amountPaise: 150000
      });
      expect(settleRes.body.pendingTransfers[0].upiLink).toContain('upi://pay?');

      // Non-receiver debtor Bob cannot mark settlement paid (403)
      const bobMarkPaidForbidden = await bobAgent.post(`/api/trips/${trip.id}/settlements`).send({
        fromMemberId: mBob.id,
        toMemberId: mAlice.id,
        amountPaise: 150000
      });
      expect(bobMarkPaidForbidden.status).toBe(403);

      // Receiver/Owner Alice marks settlement as paid (201)
      const markPaidRes = await aliceAgent.post(`/api/trips/${trip.id}/settlements`).send({
        fromMemberId: mBob.id,
        toMemberId: mAlice.id,
        amountPaise: 150000
      });
      expect(markPaidRes.status).toBe(201);
      expect(markPaidRes.body.pendingTransfers).toHaveLength(0);
      expect(markPaidRes.body.paidSettlements).toHaveLength(1);
      const paidSettlementId = markPaidRes.body.paidSettlements[0].id as string;

      // Debtor Bob cannot undo paid settlement (403)
      const bobUndoForbidden = await bobAgent.delete(
        `/api/trips/${trip.id}/settlements/${paidSettlementId}`
      );
      expect(bobUndoForbidden.status).toBe(403);

      // Editing expense after paid settlement keeps paid record intact and creates new pending diff
      const updatedExpRes = await aliceAgent
        .patch(`/api/trips/${trip.id}/expenses/${expRes.body.expense.id}`)
        .send({
          title: 'Homestay Extended',
          amountPaise: 400000,
          category: 'hotel',
          date: '2026-05-01',
          stopId,
          splitMethod: 'EQUAL',
          payers: [{ memberId: mAlice.id, amountPaise: 400000 }],
          participantIds: [mAlice.id, mBob.id]
        });
      expect(updatedExpRes.status).toBe(200);

      const planAfterEdit = await aliceAgent.get(`/api/trips/${trip.id}/settlements`);
      expect(planAfterEdit.status).toBe(200);
      expect(planAfterEdit.body.paidSettlements).toHaveLength(1);
      expect(planAfterEdit.body.paidSettlements[0].amountPaise).toBe(150000);
      expect(planAfterEdit.body.pendingTransfers).toHaveLength(1);
      expect(planAfterEdit.body.pendingTransfers[0].amountPaise).toBe(50000);

      // Owner Alice undoes the paid settlement (200)
      const undoRes = await aliceAgent.delete(
        `/api/trips/${trip.id}/settlements/${paidSettlementId}`
      );
      expect(undoRes.status).toBe(200);
      expect(undoRes.body.paidSettlements).toHaveLength(0);
      expect(undoRes.body.pendingTransfers[0].amountPaise).toBe(200000);

      // Summary & PDF export
      const summaryRes = await aliceAgent.get(`/api/trips/${trip.id}/summary`);
      expect(summaryRes.status).toBe(200);
      expect(summaryRes.body.totalSpendPaise).toBe(400000);

      const pdfRes = await aliceAgent.get(`/api/trips/${trip.id}/summary/pdf`);
      expect(pdfRes.status).toBe(200);
      expect(pdfRes.headers['content-type']).toContain('application/pdf');
    });

    it('verifies the worked example via API: A pays 4000, B pays 2000, C pays 1000, D joined after hotel stay', async () => {
      const { agent: agentA, res: resA } = await registerAndGetAgent({
        name: 'Member A',
        email: 'a_work@test.com',
        password: 'Password123',
        upiId: 'membera@upi'
      });
      expect(resA.status).toBe(201);
      const { agent: agentB } = await registerAndGetAgent({
        name: 'Member B',
        email: 'b_work@test.com',
        password: 'Password123'
      });
      const { agent: agentC } = await registerAndGetAgent({
        name: 'Member C',
        email: 'c_work@test.com',
        password: 'Password123'
      });
      const { agent: agentD } = await registerAndGetAgent({
        name: 'Member D',
        email: 'd_work@test.com',
        password: 'Password123'
      });

      const tripRes = await agentA.post('/api/trips').send({
        name: 'Worked Example Trip',
        startDate: '2026-01-01',
        endDate: '2026-01-05',
        currency: 'INR'
      });
      expect(tripRes.status).toBe(201);
      const trip = tripRes.body.trip;

      await agentB.post('/api/trips/join').send({ inviteCode: trip.inviteCode });
      await agentC.post('/api/trips/join').send({ inviteCode: trip.inviteCode });
      await agentD.post('/api/trips/join').send({ inviteCode: trip.inviteCode });

      const membersRes = await agentA.get(`/api/trips/${trip.id}/members`);
      const members = membersRes.body.members as Array<{ id: string; user: { email: string } }>;
      const mA = members.find((m) => m.user.email === 'a_work@test.com')!;
      const mB = members.find((m) => m.user.email === 'b_work@test.com')!;
      const mC = members.find((m) => m.user.email === 'c_work@test.com')!;
      const mD = members.find((m) => m.user.email === 'd_work@test.com')!;

      // Update D's joinDate to 2026-01-03 (after the Jan 1 - Jan 3 hotel stay)
      const updateDRes = await agentA
        .patch(`/api/trips/${trip.id}/members/${mD.id}`)
        .send({ joinDate: '2026-01-03', leaveDate: '2026-01-05' });
      expect(updateDRes.status).toBe(200);

      // A pays ₹4000 (400000 paise) hotel TIME_BASED Jan 1 - Jan 3
      const exp1 = await agentA.post(`/api/trips/${trip.id}/expenses`).send({
        title: 'Hotel Stay',
        amountPaise: 400000,
        category: 'hotel',
        date: '2026-01-01',
        rangeStart: '2026-01-01',
        rangeEnd: '2026-01-03',
        splitMethod: 'TIME_BASED',
        payers: [{ memberId: mA.id, amountPaise: 400000 }]
      });
      expect(exp1.status).toBe(201);

      // Verify D's hotel share is 0
      const dHotelSplit = exp1.body.expense.splits.find(
        (s: { memberId: string; sharePaise: number }) => s.memberId === mD.id
      );
      expect(dHotelSplit.sharePaise).toBe(0);

      // B pays ₹2000 (200000 paise) food EQUAL among all 4
      const exp2 = await agentB.post(`/api/trips/${trip.id}/expenses`).send({
        title: 'Group Dinner',
        amountPaise: 200000,
        category: 'food',
        date: '2026-01-03',
        splitMethod: 'EQUAL',
        payers: [{ memberId: mB.id, amountPaise: 200000 }],
        participantIds: [mA.id, mB.id, mC.id, mD.id]
      });
      expect(exp2.status).toBe(201);

      // C pays ₹1000 (100000 paise) activities EQUAL among all 4
      const exp3 = await agentC.post(`/api/trips/${trip.id}/expenses`).send({
        title: 'Boat Ride',
        amountPaise: 100000,
        category: 'activities',
        date: '2026-01-04',
        splitMethod: 'EQUAL',
        payers: [{ memberId: mC.id, amountPaise: 100000 }],
        participantIds: [mA.id, mB.id, mC.id, mD.id]
      });
      expect(exp3.status).toBe(201);

      const settleRes = await agentA.get(`/api/trips/${trip.id}/settlements`);
      expect(settleRes.status).toBe(200);

      const balanceMap = Object.fromEntries(
        (
          settleRes.body.memberBalances as Array<{
            memberId: string;
            outstandingPaise: number;
          }>
        ).map((b) => [b.memberId, b.outstandingPaise])
      );

      // Total paid - total owed (sum of hotel shares = 400000, food = 50000 each, boat = 25000 each)
      expect(balanceMap[mD.id]).toBe(-75000);
      expect(balanceMap[mA.id]!).toBeGreaterThanOrEqual(191666);
      expect(balanceMap[mA.id]!).toBeLessThanOrEqual(191667);

      const transfers = settleRes.body.pendingTransfers as Array<{
        fromMemberId: string;
        toMemberId: string;
        amountPaise: number;
      }>;
      expect(transfers.length).toBe(3);
      expect(transfers.every((t) => t.toMemberId === mA.id)).toBe(true);
      const totalSettledToA = transfers.reduce((acc, t) => acc + t.amountPaise, 0);
      expect(totalSettledToA).toBe(balanceMap[mA.id]);
    });

    it('allows a non-owner receiver to mark paid and undo while rejecting unrelated members with 403', async () => {
      const { agent: ownerAgent } = await registerAndGetAgent({
        name: 'Owner',
        email: 'own_perm@test.com',
        password: 'Password123'
      });
      const { agent: receiverAgent } = await registerAndGetAgent({
        name: 'Receiver',
        email: 'recv_perm@test.com',
        password: 'Password123'
      });
      const { agent: thirdAgent } = await registerAndGetAgent({
        name: 'Third',
        email: 'third_perm@test.com',
        password: 'Password123'
      });

      const tripRes = await ownerAgent.post('/api/trips').send({
        name: 'Perm Trip',
        startDate: '2026-07-01',
        endDate: '2026-07-03',
        currency: 'INR'
      });
      const trip = tripRes.body.trip;

      await receiverAgent.post('/api/trips/join').send({ inviteCode: trip.inviteCode });
      await thirdAgent.post('/api/trips/join').send({ inviteCode: trip.inviteCode });

      const membersRes = await ownerAgent.get(`/api/trips/${trip.id}/members`);
      const members = membersRes.body.members as Array<{ id: string; user: { email: string } }>;
      const mOwner = members.find((m) => m.user.email === 'own_perm@test.com')!;
      const mReceiver = members.find((m) => m.user.email === 'recv_perm@test.com')!;
      const mThird = members.find((m) => m.user.email === 'third_perm@test.com')!;

      // Non-owner Receiver pays 30000 paise split equally among all 3
      await receiverAgent.post(`/api/trips/${trip.id}/expenses`).send({
        title: 'Shared Cab',
        amountPaise: 30000,
        category: 'transport',
        date: '2026-07-01',
        splitMethod: 'EQUAL',
        payers: [{ memberId: mReceiver.id, amountPaise: 30000 }],
        participantIds: [mOwner.id, mReceiver.id, mThird.id]
      });

      // Unrelated third member cannot mark mOwner->mReceiver paid (403)
      const thirdForbidden = await thirdAgent.post(`/api/trips/${trip.id}/settlements`).send({
        fromMemberId: mOwner.id,
        toMemberId: mReceiver.id,
        amountPaise: 10000
      });
      expect(thirdForbidden.status).toBe(403);

      // Non-owner Receiver marks mOwner->mReceiver paid (201)
      const recvPaid = await receiverAgent.post(`/api/trips/${trip.id}/settlements`).send({
        fromMemberId: mOwner.id,
        toMemberId: mReceiver.id,
        amountPaise: 10000
      });
      expect(recvPaid.status).toBe(201);
      const settlementId = recvPaid.body.paidSettlements[0].id as string;

      // Third member cannot undo (403)
      expect(
        (await thirdAgent.delete(`/api/trips/${trip.id}/settlements/${settlementId}`)).status
      ).toBe(403);

      // Non-owner Receiver can undo (200)
      expect(
        (await receiverAgent.delete(`/api/trips/${trip.id}/settlements/${settlementId}`)).status
      ).toBe(200);
    });

    it('covers health, profile UPI update, trip/stop/member CRUD + reorder, and exact/multi-payer expense edit & delete', async () => {
      // Safety check refuses non-test database URLs
      expect(() =>
        assertSafeTestDatabase('postgresql://u:p@localhost:5432/FairTrip')
      ).toThrow(/refused to run/i);
      expect(() =>
        assertSafeTestDatabase('postgresql://u:p@localhost:5432/postgres')
      ).toThrow(/refused to run/i);
      expect(() => assertSafeTestDatabase('')).toThrow(/refused to run/i);

      // Health endpoint
      const healthRes = await request(app).get('/api/health');
      expect(healthRes.status).toBe(200);
      expect(healthRes.body.status).toBe('ok');

      const { agent: ownerAgent } = await registerAndGetAgent({
        name: 'Owner',
        email: 'owner_crud@test.com',
        password: 'Password123'
      });
      await registerAndGetAgent({
        name: 'Friend',
        email: 'friend_crud@test.com',
        password: 'Password123'
      });

      // Update profile UPI ID
      const profileRes = await ownerAgent.patch('/api/auth/me').send({
        name: 'Owner Updated',
        upiId: 'owner@okicici'
      });
      expect(profileRes.status).toBe(200);
      expect(profileRes.body.user.upiId).toBe('owner@okicici');

      // Create & edit trip
      const createTrip = await ownerAgent.post('/api/trips').send({
        name: 'Original Trip',
        startDate: '2026-06-01',
        endDate: '2026-06-03',
        currency: 'INR'
      });
      expect(createTrip.status).toBe(201);
      const tripId = createTrip.body.trip.id as string;

      const editTrip = await ownerAgent.patch(`/api/trips/${tripId}`).send({
        name: 'Updated Trip Name'
      });
      expect(editTrip.status).toBe(200);
      expect(editTrip.body.trip.name).toBe('Updated Trip Name');

      // Invite friend by email
      const inviteRes = await ownerAgent.post(`/api/trips/${tripId}/members`).send({
        email: 'friend_crud@test.com'
      });
      expect(inviteRes.status).toBe(201);
      const friendMemberId = inviteRes.body.member.id as string;

      const membersRes = await ownerAgent.get(`/api/trips/${tripId}/members`);
      const ownerMemberId = (
        membersRes.body.members as Array<{ id: string; role: string }>
      ).find((m) => m.role === 'OWNER')!.id;

      // Add 2 stops, edit 1, reorder them
      const stop1 = await ownerAgent.post(`/api/trips/${tripId}/stops`).send({
        name: 'Stop One',
        lat: 12.9716,
        lng: 77.5946,
        arrivalAt: '2026-06-01T10:00:00Z',
        departureAt: '2026-06-01T18:00:00Z',
        travelMode: 'car'
      });
      const stop2 = await ownerAgent.post(`/api/trips/${tripId}/stops`).send({
        name: 'Stop Two',
        lat: 12.2958,
        lng: 76.6394,
        arrivalAt: '2026-06-02T10:00:00Z',
        departureAt: '2026-06-03T10:00:00Z',
        travelMode: 'train'
      });
      expect(stop1.status).toBe(201);
      expect(stop2.status).toBe(201);

      const editStop1 = await ownerAgent
        .patch(`/api/trips/${tripId}/stops/${stop1.body.stop.id}`)
        .send({ name: 'Stop One Edited' });
      expect(editStop1.status).toBe(200);
      expect(editStop1.body.stop.name).toBe('Stop One Edited');

      const reorderRes = await ownerAgent.patch(`/api/trips/${tripId}/stops/reorder`).send({
        stopIds: [stop2.body.stop.id, stop1.body.stop.id]
      });
      expect(reorderRes.status).toBe(200);
      expect(reorderRes.body.stops[0].id).toBe(stop2.body.stop.id);

      // EXACT split mismatch rejection
      const badExact = await ownerAgent.post(`/api/trips/${tripId}/expenses`).send({
        title: 'Bad Exact',
        amountPaise: 10000,
        category: 'food',
        date: '2026-06-01',
        splitMethod: 'EXACT',
        payers: [{ memberId: ownerMemberId, amountPaise: 10000 }],
        exactShares: [
          { memberId: ownerMemberId, sharePaise: 5000 },
          { memberId: friendMemberId, sharePaise: 4000 }
        ]
      });
      expect(badExact.status).toBe(400);

      // Multi-payer EXACT split expense tagged to stop2
      const goodExact = await ownerAgent.post(`/api/trips/${tripId}/expenses`).send({
        title: 'Multi-payer Dinner',
        amountPaise: 10000,
        category: 'food',
        date: '2026-06-02',
        stopId: stop2.body.stop.id,
        splitMethod: 'EXACT',
        payers: [
          { memberId: ownerMemberId, amountPaise: 6000 },
          { memberId: friendMemberId, amountPaise: 4000 }
        ],
        exactShares: [
          { memberId: ownerMemberId, sharePaise: 7000 },
          { memberId: friendMemberId, sharePaise: 3000 }
        ]
      });
      expect(goodExact.status).toBe(201);
      const expenseId = goodExact.body.expense.id as string;

      // Verify per-stop spend appears in stops list
      const stopsWithSpend = await ownerAgent.get(`/api/trips/${tripId}/stops`);
      expect(stopsWithSpend.body.stops[0].totalExpensePaise).toBe(10000);

      // Edit expense inside transaction
      const editExp = await ownerAgent
        .patch(`/api/trips/${tripId}/expenses/${expenseId}`)
        .send({
          title: 'Multi-payer Dinner Updated',
          amountPaise: 12000,
          category: 'food',
          date: '2026-06-02',
          stopId: stop2.body.stop.id,
          splitMethod: 'EQUAL',
          payers: [{ memberId: ownerMemberId, amountPaise: 12000 }],
          participantIds: [ownerMemberId, friendMemberId]
        });
      expect(editExp.status).toBe(200);
      expect(editExp.body.expense.amountPaise).toBe(12000);

      // Delete expense & stop, then remove friend member, then delete trip
      expect((await ownerAgent.delete(`/api/trips/${tripId}/expenses/${expenseId}`)).status).toBe(
        204
      );
      expect((await ownerAgent.delete(`/api/trips/${tripId}/stops/${stop1.body.stop.id}`)).status).toBe(
        204
      );
      expect((await ownerAgent.delete(`/api/trips/${tripId}/members/${friendMemberId}`)).status).toBe(
        204
      );
      expect((await ownerAgent.delete(`/api/trips/${tripId}`)).status).toBe(204);
    });
  });

  describe('Invite code joining', () => {
    it('joins with valid code, handles case-insensitive code, rejects invalid code with 404, and handles already-a-member', async () => {
      const { agent: ownerAgent } = await registerAndGetAgent({
        name: 'Invite Owner',
        email: 'inv_owner@test.com',
        password: 'Password123'
      });
      const { agent: friend1Agent } = await registerAndGetAgent({
        name: 'Friend 1',
        email: 'inv_f1@test.com',
        password: 'Password123'
      });
      const { agent: friend2Agent } = await registerAndGetAgent({
        name: 'Friend 2',
        email: 'inv_f2@test.com',
        password: 'Password123'
      });

      const tripRes = await ownerAgent.post('/api/trips').send({
        name: 'Invite Test Trip',
        startDate: '2026-08-01',
        endDate: '2026-08-04',
        currency: 'INR'
      });
      expect(tripRes.status).toBe(201);
      const code = tripRes.body.trip.inviteCode as string;

      // 1. Valid exact code -> 201
      const validJoin = await friend1Agent.post('/api/trips/join').send({
        inviteCode: code
      });
      expect(validJoin.status).toBe(201);
      expect(validJoin.body.alreadyMember).toBe(false);
      expect(validJoin.body.trip.id).toBe(tripRes.body.trip.id);

      // 2. Different case (lowercase + surrounding spaces) -> 201
      const lowerJoin = await friend2Agent.post('/api/trips/join').send({
        inviteCode: `  ${code.toLowerCase()}  `
      });
      expect(lowerJoin.status).toBe(201);
      expect(lowerJoin.body.alreadyMember).toBe(false);
      expect(lowerJoin.body.trip.id).toBe(tripRes.body.trip.id);

      // 3. Invalid code (short and standard length) -> 404 "Invalid invite code"
      const shortInvalid = await friend1Agent.post('/api/trips/join').send({
        inviteCode: 'ab'
      });
      expect(shortInvalid.status).toBe(404);
      expect(shortInvalid.body.error.message).toBe('Invalid invite code');

      const invalidJoin = await friend1Agent.post('/api/trips/join').send({
        inviteCode: 'NOPE9999'
      });
      expect(invalidJoin.status).toBe(404);
      expect(invalidJoin.body.error.message).toBe('Invalid invite code');

      // 4. Already a member -> 200 with clear message
      const alreadyMemberRes = await friend1Agent.post('/api/trips/join').send({
        inviteCode: code.toLowerCase()
      });
      expect(alreadyMemberRes.status).toBe(200);
      expect(alreadyMemberRes.body.alreadyMember).toBe(true);
      expect(alreadyMemberRes.body.message).toBe("You're already in this trip");
    });
  });
});
