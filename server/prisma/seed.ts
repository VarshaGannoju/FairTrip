import bcrypt from 'bcrypt';
import { prisma } from '../src/config/prisma.js';
import { createExpense } from '../src/services/expense.service.js';
import {
  getTripSettlementPlan,
  markSettlementPaid
} from '../src/services/settlement.service.js';

async function main() {
  console.log('Seeding TripSplit database...');

  const passwordHash = await bcrypt.hash('Demo@1234', 10);

  const usersData = [
    {
      name: 'Aarav Sharma',
      email: 'demo@tripsplit.dev',
      upiId: 'aarav@okicici'
    },
    {
      name: 'Riya Patel',
      email: 'riya@tripsplit.dev',
      upiId: 'riya@okaxis'
    },
    {
      name: 'Kabir Mehta',
      email: 'kabir@tripsplit.dev',
      upiId: 'kabir@okhdfcbank'
    },
    {
      name: 'Neha Verma',
      email: 'neha@tripsplit.dev',
      upiId: 'neha@ybl'
    }
  ];

  const users: Record<string, { id: string; name: string; email: string }> = {};

  for (const u of usersData) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {
        name: u.name,
        upiId: u.upiId,
        passwordHash
      },
      create: {
        name: u.name,
        email: u.email,
        upiId: u.upiId,
        passwordHash
      }
    });
    users[u.email] = user;
  }

  const demoUser = users['demo@tripsplit.dev']!;
  const riya = users['riya@tripsplit.dev']!;
  const kabir = users['kabir@tripsplit.dev']!;
  const neha = users['neha@tripsplit.dev']!;

  // Remove previous seeded trip with inviteCode GOA2026 so seed is idempotent
  await prisma.trip.deleteMany({
    where: { inviteCode: 'GOA2026' }
  });

  const tripStart = new Date('2026-11-12T00:00:00.000Z');
  const tripEnd = new Date('2026-11-16T00:00:00.000Z');

  const trip = await prisma.trip.create({
    data: {
      name: 'Goa 5-Day Getaway',
      startDate: tripStart,
      endDate: tripEnd,
      currency: 'INR',
      inviteCode: 'GOA2026',
      ownerId: demoUser.id
    }
  });

  // Members with staggered join/leave dates:
  // Aarav & Riya: Nov 12 - Nov 16 (4 nights)
  // Kabir: Nov 12 - Nov 15 (leaves 1 day early, 3 nights)
  // Neha: Nov 14 - Nov 16 (joins 2 days late, 2 nights)
  const [mAarav, mRiya, mKabir, mNeha] = await Promise.all([
    prisma.tripMember.create({
      data: {
        tripId: trip.id,
        userId: demoUser.id,
        role: 'OWNER',
        joinDate: new Date('2026-11-12T00:00:00.000Z'),
        leaveDate: new Date('2026-11-16T00:00:00.000Z')
      }
    }),
    prisma.tripMember.create({
      data: {
        tripId: trip.id,
        userId: riya.id,
        role: 'MEMBER',
        joinDate: new Date('2026-11-12T00:00:00.000Z'),
        leaveDate: new Date('2026-11-16T00:00:00.000Z')
      }
    }),
    prisma.tripMember.create({
      data: {
        tripId: trip.id,
        userId: kabir.id,
        role: 'MEMBER',
        joinDate: new Date('2026-11-12T00:00:00.000Z'),
        leaveDate: new Date('2026-11-15T00:00:00.000Z')
      }
    }),
    prisma.tripMember.create({
      data: {
        tripId: trip.id,
        userId: neha.id,
        role: 'MEMBER',
        joinDate: new Date('2026-11-14T00:00:00.000Z'),
        leaveDate: new Date('2026-11-16T00:00:00.000Z')
      }
    })
  ]);

  const stopsData = [
    {
      name: 'Dabolim Airport (GOI)',
      lat: 15.3808,
      lng: 73.8314,
      arrivalAt: new Date('2026-11-12T09:30:00.000Z'),
      departureAt: new Date('2026-11-12T11:00:00.000Z'),
      travelMode: 'flight' as const,
      orderIndex: 0
    },
    {
      name: 'Baga Beach Villa',
      lat: 15.5553,
      lng: 73.7517,
      arrivalAt: new Date('2026-11-12T12:30:00.000Z'),
      departureAt: new Date('2026-11-14T10:00:00.000Z'),
      travelMode: 'car' as const,
      orderIndex: 1
    },
    {
      name: 'Chapora Fort & Vagator',
      lat: 15.6054,
      lng: 73.7367,
      arrivalAt: new Date('2026-11-13T16:00:00.000Z'),
      departureAt: new Date('2026-11-13T19:30:00.000Z'),
      travelMode: 'bike' as const,
      orderIndex: 2
    },
    {
      name: 'Fontainhas Latin Quarter, Panaji',
      lat: 15.4979,
      lng: 73.8305,
      arrivalAt: new Date('2026-11-14T11:30:00.000Z'),
      departureAt: new Date('2026-11-14T17:00:00.000Z'),
      travelMode: 'car' as const,
      orderIndex: 3
    },
    {
      name: 'Palolem Beach Cottages',
      lat: 15.01,
      lng: 74.0232,
      arrivalAt: new Date('2026-11-14T19:30:00.000Z'),
      departureAt: new Date('2026-11-16T12:00:00.000Z'),
      travelMode: 'bus' as const,
      orderIndex: 4
    }
  ];

  const stops = [];
  for (const s of stopsData) {
    stops.push(
      await prisma.stop.create({
        data: {
          tripId: trip.id,
          ...s
        }
      })
    );
  }

  const [stopAirport, stopBaga, stopChapora, stopPanaji, stopPalolem] = stops;

  // 12 expenses across all categories and all 3 split methods
  await createExpense(trip.id, demoUser.id, {
    title: 'Airport Cab to North Goa',
    amountPaise: 180000, // ₹1,800
    category: 'transport',
    date: new Date('2026-11-12T11:30:00.000Z'),
    stopId: stopAirport!.id,
    splitMethod: 'EQUAL',
    payers: [{ memberId: mAarav.id, amountPaise: 180000 }],
    participantIds: [mAarav.id, mRiya.id, mKabir.id]
  });

  await createExpense(trip.id, demoUser.id, {
    title: 'Baga Beach Villa Stay (2 Nights)',
    amountPaise: 1200000, // ₹12,000 (Nov 12-14: Aarav, Riya, Kabir -> Neha has 0 overlap)
    category: 'hotel',
    date: new Date('2026-11-12T14:00:00.000Z'),
    rangeStart: new Date('2026-11-12T00:00:00.000Z'),
    rangeEnd: new Date('2026-11-14T00:00:00.000Z'),
    stopId: stopBaga!.id,
    splitMethod: 'TIME_BASED',
    payers: [
      { memberId: mAarav.id, amountPaise: 800000 },
      { memberId: mRiya.id, amountPaise: 400000 }
    ]
  });

  await createExpense(trip.id, riya.id, {
    title: 'Thalassa Seafood Dinner',
    amountPaise: 425000, // ₹4,250
    category: 'food',
    date: new Date('2026-11-12T20:30:00.000Z'),
    stopId: stopBaga!.id,
    splitMethod: 'EQUAL',
    payers: [{ memberId: mRiya.id, amountPaise: 425000 }],
    participantIds: [mAarav.id, mRiya.id, mKabir.id]
  });

  await createExpense(trip.id, kabir.id, {
    title: 'Scooter Rentals (3 Bikes, 2 Days)',
    amountPaise: 240000, // ₹2,400
    category: 'transport',
    date: new Date('2026-11-13T09:00:00.000Z'),
    stopId: stopChapora!.id,
    splitMethod: 'EQUAL',
    payers: [{ memberId: mKabir.id, amountPaise: 240000 }],
    participantIds: [mAarav.id, mRiya.id, mKabir.id]
  });

  await createExpense(trip.id, demoUser.id, {
    title: 'Water Sports Combo at Baga',
    amountPaise: 510000, // ₹5,100
    category: 'activities',
    date: new Date('2026-11-13T11:30:00.000Z'),
    stopId: stopBaga!.id,
    splitMethod: 'EXACT',
    payers: [{ memberId: mAarav.id, amountPaise: 510000 }],
    exactShares: [
      { memberId: mAarav.id, sharePaise: 200000 },
      { memberId: mRiya.id, sharePaise: 150000 },
      { memberId: mKabir.id, sharePaise: 160000 }
    ]
  });

  await createExpense(trip.id, kabir.id, {
    title: 'Chapora Sunset Cafe & Snacks',
    amountPaise: 95000, // ₹950
    category: 'food',
    date: new Date('2026-11-13T18:00:00.000Z'),
    stopId: stopChapora!.id,
    splitMethod: 'EQUAL',
    payers: [{ memberId: mKabir.id, amountPaise: 95000 }],
    participantIds: [mAarav.id, mRiya.id, mKabir.id]
  });

  await createExpense(trip.id, riya.id, {
    title: 'Anjuna Flea Market Souvenirs',
    amountPaise: 260000, // ₹2,600
    category: 'shopping',
    date: new Date('2026-11-14T10:30:00.000Z'),
    stopId: stopBaga!.id,
    splitMethod: 'EXACT',
    payers: [{ memberId: mRiya.id, amountPaise: 260000 }],
    exactShares: [
      { memberId: mAarav.id, sharePaise: 70000 },
      { memberId: mRiya.id, sharePaise: 110000 },
      { memberId: mKabir.id, sharePaise: 80000 }
    ]
  });

  await createExpense(trip.id, demoUser.id, {
    title: 'Fontainhas Heritage Walk & Bakery',
    amountPaise: 160000, // ₹1,600 (Neha joins on Nov 14!)
    category: 'food',
    date: new Date('2026-11-14T14:00:00.000Z'),
    stopId: stopPanaji!.id,
    splitMethod: 'EQUAL',
    payers: [{ memberId: mAarav.id, amountPaise: 160000 }],
    participantIds: [mAarav.id, mRiya.id, mKabir.id, mNeha.id]
  });

  await createExpense(trip.id, neha.id, {
    title: 'Palolem Beachfront Cottages (2 Nights)',
    amountPaise: 1400000, // ₹14,000 (Nov 14-16: Aarav 2n, Riya 2n, Kabir 1n, Neha 2n => 7 person-nights)
    category: 'hotel',
    date: new Date('2026-11-14T20:00:00.000Z'),
    rangeStart: new Date('2026-11-14T00:00:00.000Z'),
    rangeEnd: new Date('2026-11-16T00:00:00.000Z'),
    stopId: stopPalolem!.id,
    splitMethod: 'TIME_BASED',
    payers: [
      { memberId: mNeha.id, amountPaise: 700000 },
      { memberId: mRiya.id, amountPaise: 700000 }
    ]
  });

  await createExpense(trip.id, riya.id, {
    title: 'Palolem Kayaking & Dolphin Tour',
    amountPaise: 320000, // ₹3,200
    category: 'activities',
    date: new Date('2026-11-15T08:30:00.000Z'),
    stopId: stopPalolem!.id,
    splitMethod: 'EQUAL',
    payers: [{ memberId: mRiya.id, amountPaise: 320000 }],
    participantIds: [mAarav.id, mRiya.id, mKabir.id, mNeha.id]
  });

  await createExpense(trip.id, neha.id, {
    title: 'Sunscreen, First Aid & Beach Supplies',
    amountPaise: 84000, // ₹840
    category: 'other',
    date: new Date('2026-11-15T12:00:00.000Z'),
    stopId: stopPalolem!.id,
    splitMethod: 'EQUAL',
    payers: [{ memberId: mNeha.id, amountPaise: 84000 }],
    participantIds: [mAarav.id, mRiya.id, mNeha.id]
  });

  await createExpense(trip.id, demoUser.id, {
    title: 'South Goa Return Taxi to Airport',
    amountPaise: 270000, // ₹2,700 (Kabir already left Nov 15)
    category: 'transport',
    date: new Date('2026-11-16T09:30:00.000Z'),
    stopId: stopPalolem!.id,
    splitMethod: 'EQUAL',
    payers: [{ memberId: mAarav.id, amountPaise: 270000 }],
    participantIds: [mAarav.id, mRiya.id, mNeha.id]
  });

  const initialPlan = await getTripSettlementPlan(trip.id);
  const firstPaid = initialPlan.pendingTransfers[initialPlan.pendingTransfers.length - 1];
  if (firstPaid) {
    await markSettlementPaid(
      trip.id,
      { userId: demoUser.id, role: 'OWNER' },
      {
        fromMemberId: firstPaid.fromMemberId,
        toMemberId: firstPaid.toMemberId,
        amountPaise: firstPaid.amountPaise
      }
    );
  }

  const plan = await getTripSettlementPlan(trip.id);

  console.log(`Seeded trip "${trip.name}" (inviteCode: ${trip.inviteCode})`);
  console.log(`Paid settlements (${plan.paidSettlements.length}):`);
  for (const s of plan.paidSettlements) {
    console.log(
      `  [PAID] ${s.fromName} -> ${s.toName}: INR ${(s.amountPaise / 100).toFixed(2)}`
    );
  }
  console.log(`Pending transfers (${plan.pendingTransfers.length}):`);
  for (const t of plan.pendingTransfers) {
    console.log(
      `  [PENDING] ${t.fromName} -> ${t.toName}: INR ${(t.amountPaise / 100).toFixed(2)}`
    );
  }
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
