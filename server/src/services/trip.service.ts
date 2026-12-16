import crypto from 'node:crypto';
import { prisma } from '../config/prisma.js';
import { badRequest, notFound } from '../lib/errors.js';
import { computeBalances } from '../lib/splitEngine.js';
import { getTripSettlementPlan } from './settlement.service.js';

function generateInviteCode(): string {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

export async function listUserTrips(userId: string) {
  const memberships = await prisma.tripMember.findMany({
    where: { userId },
    include: {
      trip: {
        include: {
          _count: {
            select: { members: true, stops: true, expenses: true }
          },
          expenses: {
            select: { amountPaise: true }
          }
        }
      }
    },
    orderBy: {
      trip: { startDate: 'desc' }
    }
  });

  return memberships.map((m) => ({
    id: m.trip.id,
    name: m.trip.name,
    startDate: m.trip.startDate,
    endDate: m.trip.endDate,
    currency: m.trip.currency,
    inviteCode: m.trip.inviteCode,
    ownerId: m.trip.ownerId,
    role: m.role,
    memberCount: m.trip._count.members,
    stopCount: m.trip._count.stops,
    expenseCount: m.trip._count.expenses,
    totalSpendPaise: m.trip.expenses.reduce((sum, e) => sum + e.amountPaise, 0)
  }));
}

export async function createTrip(
  userId: string,
  input: {
    name: string;
    startDate: Date;
    endDate: Date;
    currency: string;
  }
) {
  let inviteCode = generateInviteCode();
  for (let i = 0; i < 5; i++) {
    const exists = await prisma.trip.findUnique({ where: { inviteCode } });
    if (!exists) break;
    inviteCode = generateInviteCode();
  }

  return prisma.$transaction(async (tx) => {
    const trip = await tx.trip.create({
      data: {
        name: input.name,
        startDate: input.startDate,
        endDate: input.endDate,
        currency: input.currency.toUpperCase(),
        inviteCode,
        ownerId: userId
      }
    });

    await tx.tripMember.create({
      data: {
        tripId: trip.id,
        userId,
        role: 'OWNER',
        joinDate: input.startDate,
        leaveDate: input.endDate
      }
    });

    return trip;
  });
}

export async function getTripDetail(tripId: string) {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              upiId: true
            }
          }
        },
        orderBy: [{ role: 'asc' }, { createdAt: 'asc' }]
      },
      stops: {
        orderBy: { orderIndex: 'asc' }
      }
    }
  });

  if (!trip) {
    throw notFound('Trip not found');
  }

  return trip;
}

export async function updateTrip(
  tripId: string,
  input: {
    name?: string;
    startDate?: Date;
    endDate?: Date;
    currency?: string;
  }
) {
  const existing = await prisma.trip.findUnique({ where: { id: tripId } });
  if (!existing) {
    throw notFound('Trip not found');
  }

  const nextStart = input.startDate ?? existing.startDate;
  const nextEnd = input.endDate ?? existing.endDate;
  if (nextEnd < nextStart) {
    throw badRequest('End date must be on or after start date');
  }

  return prisma.trip.update({
    where: { id: tripId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.currency !== undefined ? { currency: input.currency.toUpperCase() } : {})
    }
  });
}

export async function deleteTrip(tripId: string): Promise<void> {
  await prisma.trip.delete({
    where: { id: tripId }
  });
}

export async function joinTripByInviteCode(userId: string, inviteCode: string) {
  const cleanedCode = inviteCode.trim();
  const trip = await prisma.trip.findFirst({
    where: {
      inviteCode: {
        equals: cleanedCode,
        mode: 'insensitive'
      }
    }
  });

  if (!trip) {
    throw notFound('Invalid invite code');
  }

  const existingMember = await prisma.tripMember.findUnique({
    where: {
      tripId_userId: {
        tripId: trip.id,
        userId
      }
    }
  });

  if (existingMember) {
    return {
      trip,
      membership: existingMember,
      alreadyMember: true,
      message: "You're already in this trip"
    };
  }

  const membership = await prisma.tripMember.create({
    data: {
      tripId: trip.id,
      userId,
      role: 'MEMBER',
      joinDate: trip.startDate,
      leaveDate: trip.endDate
    }
  });

  return {
    trip,
    membership,
    alreadyMember: false,
    message: 'Joined trip successfully'
  };
}

export async function getTripSummary(tripId: string) {
  const trip = await getTripDetail(tripId);

  const expenses = await prisma.expense.findMany({
    where: { tripId },
    include: {
      payers: true,
      splits: true,
      stop: {
        select: { id: true, name: true }
      }
    },
    orderBy: { date: 'asc' }
  });

  const paidSettlements = await prisma.settlement.findMany({
    where: { tripId, status: 'PAID' },
    orderBy: { paidAt: 'desc' }
  });

  const memberIds = trip.members.map((m) => m.id);
  const rawNetBalances = computeBalances(memberIds, expenses);
  const outstandingBalances = computeBalances(memberIds, expenses, paidSettlements);

  const paidByMember: Record<string, number> = {};
  const owedByMember: Record<string, number> = {};
  const categoryTotals: Record<string, number> = {};
  const dayTotals: Record<string, number> = {};
  const stopTotals: Record<string, { stopId: string; stopName: string; amountPaise: number }> = {};

  for (const mId of memberIds) {
    paidByMember[mId] = 0;
    owedByMember[mId] = 0;
  }

  let totalSpendPaise = 0;

  for (const exp of expenses) {
    totalSpendPaise += exp.amountPaise;

    categoryTotals[exp.category] = (categoryTotals[exp.category] ?? 0) + exp.amountPaise;

    const dayKey = exp.date.toISOString().slice(0, 10);
    dayTotals[dayKey] = (dayTotals[dayKey] ?? 0) + exp.amountPaise;

    if (exp.stop) {
      const current = stopTotals[exp.stop.id] ?? {
        stopId: exp.stop.id,
        stopName: exp.stop.name,
        amountPaise: 0
      };
      current.amountPaise += exp.amountPaise;
      stopTotals[exp.stop.id] = current;
    }

    for (const p of exp.payers) {
      paidByMember[p.memberId] = (paidByMember[p.memberId] ?? 0) + p.amountPaise;
    }

    for (const s of exp.splits) {
      owedByMember[s.memberId] = (owedByMember[s.memberId] ?? 0) + s.sharePaise;
    }
  }

  const settlementPlan = await getTripSettlementPlan(tripId);

  const memberSpend = trip.members.map((m) => ({
    memberId: m.id,
    userId: m.userId,
    name: m.user.name,
    email: m.user.email,
    upiId: m.user.upiId,
    role: m.role,
    joinDate: m.joinDate,
    leaveDate: m.leaveDate,
    paidPaise: paidByMember[m.id] ?? 0,
    owedPaise: owedByMember[m.id] ?? 0,
    netPaise: rawNetBalances[m.id] ?? 0,
    outstandingPaise: outstandingBalances[m.id] ?? 0
  }));

  const categorySpend = Object.entries(categoryTotals)
    .map(([category, amountPaise]) => ({ category, amountPaise }))
    .sort((a, b) => b.amountPaise - a.amountPaise);

  const daySpend = Object.entries(dayTotals)
    .map(([date, amountPaise]) => ({ date, amountPaise }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const stopSpend = Object.values(stopTotals);

  return {
    trip: {
      id: trip.id,
      name: trip.name,
      startDate: trip.startDate,
      endDate: trip.endDate,
      currency: trip.currency,
      inviteCode: trip.inviteCode,
      ownerId: trip.ownerId
    },
    totalSpendPaise,
    expenseCount: expenses.length,
    memberSpend,
    categorySpend,
    daySpend,
    stopSpend,
    settlementPlan
  };
}
