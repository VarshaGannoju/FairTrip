import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../config/prisma.js';
import { forbidden, getParam, notFound, unauthorized } from '../lib/errors.js';

export async function requireTripMember(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw unauthorized();
    }

    const rawTripId = req.params.id ?? req.params.tripId;
    if (!rawTripId) {
      throw notFound('Trip ID is missing');
    }
    const tripId = getParam(rawTripId, 'tripId');

    const trip = await prisma.trip.findUnique({
      where: { id: tripId },
      select: { id: true }
    });
    if (!trip) {
      throw notFound('Trip not found');
    }

    const membership = await prisma.tripMember.findUnique({
      where: {
        tripId_userId: {
          tripId,
          userId: req.user.id
        }
      }
    });

    if (!membership) {
      throw forbidden('You are not a member of this trip');
    }

    req.tripMembership = membership;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireTripOwner(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.tripMembership) {
    next(forbidden('Trip membership verification required'));
    return;
  }

  if (req.tripMembership.role !== 'OWNER') {
    next(forbidden('Only the trip owner can perform this action'));
    return;
  }

  next();
}
