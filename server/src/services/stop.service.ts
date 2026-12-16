import type { TravelMode } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { badRequest, notFound } from '../lib/errors.js';

export async function listStops(tripId: string) {
  const stops = await prisma.stop.findMany({
    where: { tripId },
    include: {
      expenses: {
        select: { amountPaise: true }
      }
    },
    orderBy: { orderIndex: 'asc' }
  });

  return stops.map((s) => ({
    id: s.id,
    tripId: s.tripId,
    name: s.name,
    lat: s.lat,
    lng: s.lng,
    arrivalAt: s.arrivalAt,
    departureAt: s.departureAt,
    travelMode: s.travelMode,
    orderIndex: s.orderIndex,
    createdAt: s.createdAt,
    totalExpensePaise: s.expenses.reduce((sum, e) => sum + e.amountPaise, 0)
  }));
}

export async function createStop(
  tripId: string,
  input: {
    name: string;
    lat: number;
    lng: number;
    arrivalAt: Date;
    departureAt: Date;
    travelMode: TravelMode;
    orderIndex?: number;
  }
) {
  let orderIndex = input.orderIndex;
  if (orderIndex === undefined) {
    const maxStop = await prisma.stop.findFirst({
      where: { tripId },
      orderBy: { orderIndex: 'desc' },
      select: { orderIndex: true }
    });
    orderIndex = maxStop ? maxStop.orderIndex + 1 : 0;
  }

  return prisma.stop.create({
    data: {
      tripId,
      name: input.name,
      lat: input.lat,
      lng: input.lng,
      arrivalAt: input.arrivalAt,
      departureAt: input.departureAt,
      travelMode: input.travelMode,
      orderIndex
    }
  });
}

export async function updateStop(
  tripId: string,
  stopId: string,
  input: {
    name?: string;
    lat?: number;
    lng?: number;
    arrivalAt?: Date;
    departureAt?: Date;
    travelMode?: TravelMode;
    orderIndex?: number;
  }
) {
  const existing = await prisma.stop.findFirst({
    where: { id: stopId, tripId }
  });
  if (!existing) {
    throw notFound('Stop not found');
  }

  const nextArrival = input.arrivalAt ?? existing.arrivalAt;
  const nextDeparture = input.departureAt ?? existing.departureAt;
  if (nextDeparture < nextArrival) {
    throw badRequest('Departure time must be on or after arrival time');
  }

  return prisma.stop.update({
    where: { id: stopId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.lat !== undefined ? { lat: input.lat } : {}),
      ...(input.lng !== undefined ? { lng: input.lng } : {}),
      ...(input.arrivalAt !== undefined ? { arrivalAt: input.arrivalAt } : {}),
      ...(input.departureAt !== undefined ? { departureAt: input.departureAt } : {}),
      ...(input.travelMode !== undefined ? { travelMode: input.travelMode } : {}),
      ...(input.orderIndex !== undefined ? { orderIndex: input.orderIndex } : {})
    }
  });
}

export async function deleteStop(tripId: string, stopId: string): Promise<void> {
  const existing = await prisma.stop.findFirst({
    where: { id: stopId, tripId }
  });
  if (!existing) {
    throw notFound('Stop not found');
  }

  await prisma.stop.delete({
    where: { id: stopId }
  });
}

export async function reorderStops(tripId: string, stopIds: string[]) {
  const existingStops = await prisma.stop.findMany({
    where: { tripId },
    select: { id: true }
  });

  const existingIdSet = new Set(existingStops.map((s) => s.id));
  if (
    stopIds.length !== existingStops.length ||
    new Set(stopIds).size !== stopIds.length ||
    stopIds.some((id) => !existingIdSet.has(id))
  ) {
    throw badRequest('stopIds must contain each stop in the trip exactly once');
  }

  await prisma.$transaction(
    stopIds.map((id, index) =>
      prisma.stop.update({
        where: { id },
        data: { orderIndex: index }
      })
    )
  );

  return listStops(tripId);
}
