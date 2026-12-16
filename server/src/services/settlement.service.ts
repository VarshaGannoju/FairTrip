import { prisma } from '../config/prisma.js';
import { badRequest, forbidden, notFound } from '../lib/errors.js';
import { computeBalances, minimizeTransfers } from '../lib/splitEngine.js';

function buildUpiDeepLink(params: {
  upiId: string | null;
  recipientName: string;
  amountPaise: number;
  currency: string;
}): string | null {
  if (!params.upiId) return null;
  const amount = (params.amountPaise / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: params.upiId,
    pn: params.recipientName,
    am: amount,
    cu: params.currency,
    tn: 'TripSplit'
  });
  return `upi://pay?${query.toString()}`;
}

export async function getTripSettlementPlan(tripId: string) {
  const trip = await prisma.trip.findUnique({
    where: { id: tripId },
    select: { id: true, currency: true }
  });
  if (!trip) {
    throw notFound('Trip not found');
  }

  const members = await prisma.tripMember.findMany({
    where: { tripId },
    include: {
      user: {
        select: { id: true, name: true, email: true, upiId: true }
      }
    },
    orderBy: [{ role: 'asc' }, { createdAt: 'asc' }]
  });

  const expenses = await prisma.expense.findMany({
    where: { tripId },
    include: {
      payers: true,
      splits: true
    }
  });

  const paidSettlements = await prisma.settlement.findMany({
    where: { tripId, status: 'PAID' },
    include: {
      fromMember: {
        include: {
          user: { select: { id: true, name: true, email: true, upiId: true } }
        }
      },
      toMember: {
        include: {
          user: { select: { id: true, name: true, email: true, upiId: true } }
        }
      }
    },
    orderBy: { paidAt: 'desc' }
  });

  const memberIds = members.map((m) => m.id);
  const memberById = new Map(members.map((m) => [m.id, m]));

  const rawBalances = computeBalances(memberIds, expenses);
  const outstandingBalances = computeBalances(memberIds, expenses, paidSettlements);
  const transfers = minimizeTransfers(outstandingBalances);

  const memberBalances = members.map((m) => ({
    memberId: m.id,
    userId: m.userId,
    name: m.user.name,
    email: m.user.email,
    upiId: m.user.upiId,
    rawNetPaise: rawBalances[m.id] ?? 0,
    outstandingPaise: outstandingBalances[m.id] ?? 0
  }));

  const pendingTransfers = transfers.map((t) => {
    const fromMember = memberById.get(t.fromMemberId);
    const toMember = memberById.get(t.toMemberId);
    const toUpiId = toMember?.user.upiId ?? null;
    const toName = toMember?.user.name ?? 'Member';

    return {
      fromMemberId: t.fromMemberId,
      fromName: fromMember?.user.name ?? 'Member',
      fromEmail: fromMember?.user.email ?? '',
      toMemberId: t.toMemberId,
      toUserId: toMember?.userId ?? '',
      toName,
      toEmail: toMember?.user.email ?? '',
      toUpiId,
      amountPaise: t.amountPaise,
      upiLink: buildUpiDeepLink({
        upiId: toUpiId,
        recipientName: toName,
        amountPaise: t.amountPaise,
        currency: trip.currency
      })
    };
  });

  return {
    currency: trip.currency,
    memberBalances,
    pendingTransfers,
    paidSettlements: paidSettlements.map((s) => ({
      id: s.id,
      fromMemberId: s.fromMemberId,
      fromName: s.fromMember.user.name,
      toMemberId: s.toMemberId,
      toUserId: s.toMember.userId,
      toName: s.toMember.user.name,
      amountPaise: s.amountPaise,
      status: s.status,
      paidAt: s.paidAt
    }))
  };
}

export async function markSettlementPaid(
  tripId: string,
  actor: { userId: string; role: 'OWNER' | 'MEMBER' },
  input: {
    fromMemberId: string;
    toMemberId: string;
    amountPaise: number;
  }
) {
  const members = await prisma.tripMember.findMany({
    where: {
      tripId,
      id: { in: [input.fromMemberId, input.toMemberId] }
    },
    select: { id: true, userId: true }
  });

  if (members.length !== 2) {
    throw badRequest('Both fromMemberId and toMemberId must belong to this trip');
  }

  const toMember = members.find((m) => m.id === input.toMemberId);
  if (!toMember) {
    throw badRequest('Recipient member not found in trip');
  }

  if (actor.role !== 'OWNER' && toMember.userId !== actor.userId) {
    throw forbidden('Only the settlement recipient or the trip owner can mark a settlement as paid');
  }

  return prisma.settlement.create({
    data: {
      tripId,
      fromMemberId: input.fromMemberId,
      toMemberId: input.toMemberId,
      amountPaise: input.amountPaise,
      status: 'PAID',
      paidAt: new Date()
    }
  });
}

export async function undoSettlementPaid(
  tripId: string,
  settlementId: string,
  actor: { userId: string; role: 'OWNER' | 'MEMBER' }
): Promise<void> {
  const settlement = await prisma.settlement.findFirst({
    where: { id: settlementId, tripId },
    include: {
      toMember: {
        select: { userId: true }
      }
    }
  });

  if (!settlement) {
    throw notFound('Settlement record not found');
  }

  if (actor.role !== 'OWNER' && settlement.toMember.userId !== actor.userId) {
    throw forbidden('Only the settlement recipient or the trip owner can undo a paid settlement');
  }

  await prisma.settlement.delete({
    where: { id: settlementId }
  });
}
