import type { NextFunction, Request, Response } from 'express';
import { getParam } from '../lib/errors.js';
import * as tripService from '../services/trip.service.js';
import { generateTripSummaryPdf } from '../services/pdf.service.js';

export async function listTrips(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const trips = await tripService.listUserTrips(req.user!.id);
    res.status(200).json({ trips });
  } catch (err) {
    next(err);
  }
}

export async function createTrip(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const trip = await tripService.createTrip(req.user!.id, req.body);
    res.status(201).json({ trip });
  } catch (err) {
    next(err);
  }
}

export async function getTrip(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const trip = await tripService.getTripDetail(getParam(req.params.id, 'id'));
    res.status(200).json({ trip, currentMembership: req.tripMembership });
  } catch (err) {
    next(err);
  }
}

export async function updateTrip(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const trip = await tripService.updateTrip(getParam(req.params.id, 'id'), req.body);
    res.status(200).json({ trip });
  } catch (err) {
    next(err);
  }
}

export async function deleteTrip(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await tripService.deleteTrip(getParam(req.params.id, 'id'));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function joinTrip(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await tripService.joinTripByInviteCode(
      req.user!.id,
      req.body.inviteCode
    );
    res.status(result.alreadyMember ? 200 : 201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getSummary(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const summary = await tripService.getTripSummary(getParam(req.params.id, 'id'));
    res.status(200).json(summary);
  } catch (err) {
    next(err);
  }
}

export async function getSummaryPdf(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { filename, buffer } = await generateTripSummaryPdf(getParam(req.params.id, 'id'));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}
