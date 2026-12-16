import type { ExpenseCategory, SplitMethod } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { badRequest, notFound } from '../lib/errors.js';
import { splitEqual, splitExact, splitTimeBased } from '../lib/splitEngine.js';

export interface ExpenseMutationInput {
  title: string;
  amountPaise: number;
  category: ExpenseCategory;
  date: Date;
  stopId?: string | null;
  splitMethod: SplitMethod;
  payers: Array<{ memberId: string; amountPaise: number }>;
  participantIds?: string[];
  exactShares?: Array<{ memberId: string; sharePaise: number }>;
  rangeStart?: Date | null;
  rangeEnd?: Date | null;
}

const expenseInclude = {
  payers: {
    include: {
      member: {
        include: {
          user: { select: { id: true, name: true, email: true } }
        }
      }
    }
  },
  splits: {
    include: {
      member: {
        include: {
          user: { select: { id: true, name: true, email: true } }
        }
      }
    }
  },
  stop: {
    select: { id: true, name: true }
  },
  createdBy: {
    select: { id: true, name: true, email: true }
  }
} as const;

async function computeExpenseSplitsForTrip(
  tripId: string,
  input: ExpenseMutationInput
): Promise<Array<{ memberId: string; sharePaise: number }>> {
  const tripMembers = await prisma.tripMember.findMany({
    where: { tripId },
    select: { id: true, joinDate: true, leaveDate: true }
  });

  const memberMap = new Map(tripMembers.map((m) => [m.id, m]));

  for (const payer of input.payers) {
    if (!memberMap.has(payer.memberId)) {
      throw badRequest(`Payer memberId ${payer.memberId} does not belong to this trip`);
    }
  }

  if (input.stopId) {
    const stop = await prisma.stop.findFirst({
      where: { id: input.stopId, tripId },
      select: { id: true }
    });
    if (!stop) {
      throw badRequest('Selected stop does not belong to this trip');
    }
  }

  let splitRecord: Record<string, number>;

  if (input.splitMethod === 'EQUAL') {
    const participantIds = input.participantIds ?? [];
    for (const id of participantIds) {
      if (!memberMap.has(id)) {
        throw badRequest(`Participant memberId ${id} does not belong to this trip`);
      }
    }
    splitRecord = splitEqual(input.amountPaise, participantIds);
  } else if (input.splitMethod === 'EXACT') {
    const exactShares = input.exactShares ?? [];
    for (const entry of exactShares) {
      if (!memberMap.has(entry.memberId)) {
        throw badRequest(`Participant memberId ${entry.memberId} does not belong to this trip`);
      }
    }
    splitRecord = splitExact(input.amountPaise, exactShares);
  } else {
    if (!input.rangeStart || !input.rangeEnd) {
      throw badRequest('rangeStart and rangeEnd are required for TIME_BASED split');
    }
    const targetIds =
      input.participantIds && input.participantIds.length > 0
        ? input.participantIds
        : tripMembers.map((m) => m.id);

    const selectedMembers = targetIds.map((id) => {
      const member = memberMap.get(id);
      if (!member) {
        throw badRequest(`Participant memberId ${id} does not belong to this trip`);
      }
      return {
        memberId: member.id,
        joinDate: member.joinDate,
        leaveDate: member.leaveDate
      };
    });

    splitRecord = splitTimeBased(
      input.amountPaise,
      input.rangeStart,
      input.rangeEnd,
      selectedMembers
    );
  }

  return Object.entries(splitRecord).map(([memberId, sharePaise]) => ({
    memberId,
    sharePaise
  }));
}

export async function listExpenses(tripId: string) {
  return prisma.expense.findMany({
    where: { tripId },
    include: expenseInclude,
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }]
  });
}

export async function createExpense(
  tripId: string,
  userId: string,
  input: ExpenseMutationInput
) {
  const splitRows = await computeExpenseSplitsForTrip(tripId, input);

  return prisma.$transaction(async (tx) => {
    const expense = await tx.expense.create({
      data: {
        tripId,
        title: input.title,
        amountPaise: input.amountPaise,
        category: input.category,
        date: input.date,
        rangeStart: input.splitMethod === 'TIME_BASED' ? (input.rangeStart ?? null) : null,
        rangeEnd: input.splitMethod === 'TIME_BASED' ? (input.rangeEnd ?? null) : null,
        stopId: input.stopId ?? null,
        splitMethod: input.splitMethod,
        createdById: userId,
        payers: {
          create: input.payers.map((p) => ({
            memberId: p.memberId,
            amountPaise: p.amountPaise
          }))
        },
        splits: {
          create: splitRows
        }
      },
      include: expenseInclude
    });

    return expense;
  });
}

export async function updateExpense(
  tripId: string,
  expenseId: string,
  input: ExpenseMutationInput
) {
  const existing = await prisma.expense.findFirst({
    where: { id: expenseId, tripId },
    select: { id: true }
  });
  if (!existing) {
    throw notFound('Expense not found');
  }

  const splitRows = await computeExpenseSplitsForTrip(tripId, input);

  return prisma.$transaction(async (tx) => {
    await tx.expensePayer.deleteMany({ where: { expenseId } });
    await tx.expenseSplit.deleteMany({ where: { expenseId } });

    return tx.expense.update({
      where: { id: expenseId },
      data: {
        title: input.title,
        amountPaise: input.amountPaise,
        category: input.category,
        date: input.date,
        rangeStart: input.splitMethod === 'TIME_BASED' ? (input.rangeStart ?? null) : null,
        rangeEnd: input.splitMethod === 'TIME_BASED' ? (input.rangeEnd ?? null) : null,
        stopId: input.stopId ?? null,
        splitMethod: input.splitMethod,
        payers: {
          create: input.payers.map((p) => ({
            memberId: p.memberId,
            amountPaise: p.amountPaise
          }))
        },
        splits: {
          create: splitRows
        }
      },
      include: expenseInclude
    });
  });
}

export async function deleteExpense(tripId: string, expenseId: string): Promise<void> {
  const existing = await prisma.expense.findFirst({
    where: { id: expenseId, tripId },
    select: { id: true }
  });
  if (!existing) {
    throw notFound('Expense not found');
  }

  await prisma.expense.delete({
    where: { id: expenseId }
  });
}
