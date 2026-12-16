import { prisma } from '../config/prisma.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';

export async function listTripMembers(tripId: string) {
  return prisma.tripMember.findMany({
    where: { tripId },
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
  });
}

export async function inviteMemberByEmail(
  tripId: string,
  input: {
    email: string;
    joinDate?: Date;
    leaveDate?: Date;
  }
) {
  const trip = await prisma.trip.findUnique({ where: { id: tripId } });
  if (!trip) {
    throw notFound('Trip not found');
  }

  const user = await prisma.user.findUnique({
    where: { email: input.email }
  });
  if (!user) {
    throw notFound(
      `No TripSplit account found for ${input.email}. Share the invite code (${trip.inviteCode}) so they can register and join.`
    );
  }

  const existing = await prisma.tripMember.findUnique({
    where: {
      tripId_userId: {
        tripId,
        userId: user.id
      }
    }
  });
  if (existing) {
    throw conflict('This user is already a member of the trip');
  }

  const joinDate = input.joinDate ?? trip.startDate;
  const leaveDate = input.leaveDate ?? trip.endDate;

  if (leaveDate < joinDate) {
    throw badRequest('Leave date must be on or after join date');
  }

  return prisma.tripMember.create({
    data: {
      tripId,
      userId: user.id,
      role: 'MEMBER',
      joinDate,
      leaveDate
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          upiId: true
        }
      }
    }
  });
}

export async function updateMemberDates(
  tripId: string,
  memberId: string,
  input: {
    joinDate?: Date;
    leaveDate?: Date;
  }
) {
  const member = await prisma.tripMember.findFirst({
    where: { id: memberId, tripId }
  });
  if (!member) {
    throw notFound('Trip member not found');
  }

  const nextJoin = input.joinDate ?? member.joinDate;
  const nextLeave = input.leaveDate ?? member.leaveDate;

  if (nextLeave < nextJoin) {
    throw badRequest('Leave date must be on or after join date');
  }

  return prisma.tripMember.update({
    where: { id: memberId },
    data: {
      joinDate: nextJoin,
      leaveDate: nextLeave
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          upiId: true
        }
      }
    }
  });
}

export async function removeTripMember(tripId: string, memberId: string): Promise<void> {
  const member = await prisma.tripMember.findFirst({
    where: { id: memberId, tripId }
  });
  if (!member) {
    throw notFound('Trip member not found');
  }

  if (member.role === 'OWNER') {
    throw badRequest('Cannot remove the trip owner');
  }

  const [payerCount, splitCount, settlementCount] = await Promise.all([
    prisma.expensePayer.count({ where: { memberId } }),
    prisma.expenseSplit.count({ where: { memberId } }),
    prisma.settlement.count({
      where: {
        OR: [{ fromMemberId: memberId }, { toMemberId: memberId }]
      }
    })
  ]);

  if (payerCount > 0 || splitCount > 0 || settlementCount > 0) {
    throw badRequest(
      'Cannot remove a member who is included in existing expenses or settlements. Remove or update those records first.'
    );
  }

  await prisma.tripMember.delete({
    where: { id: memberId }
  });
}
