import type { NextFunction, Request, Response } from 'express';
import { getParam } from '../lib/errors.js';
import * as settlementService from '../services/settlement.service.js';

export async function getSettlementPlan(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const plan = await settlementService.getTripSettlementPlan(getParam(req.params.id, 'id'));
    res.status(200).json(plan);
  } catch (err) {
    next(err);
  }
}

export async function markPaid(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tripId = getParam(req.params.id, 'id');
    const settlement = await settlementService.markSettlementPaid(
      tripId,
      {
        userId: req.user!.id,
        role: req.tripMembership!.role
      },
      req.body
    );
    const plan = await settlementService.getTripSettlementPlan(tripId);
    res.status(201).json({ settlement, ...plan });
  } catch (err) {
    next(err);
  }
}

export async function undoPaid(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tripId = getParam(req.params.id, 'id');
    const settlementId = getParam(req.params.settlementId, 'settlementId');
    await settlementService.undoSettlementPaid(tripId, settlementId, {
      userId: req.user!.id,
      role: req.tripMembership!.role
    });
    const plan = await settlementService.getTripSettlementPlan(tripId);
    res.status(200).json(plan);
  } catch (err) {
    next(err);
  }
}
