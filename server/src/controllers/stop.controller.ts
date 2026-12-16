import type { NextFunction, Request, Response } from 'express';
import { getParam } from '../lib/errors.js';
import * as stopService from '../services/stop.service.js';

export async function listStops(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stops = await stopService.listStops(getParam(req.params.id, 'id'));
    res.status(200).json({ stops });
  } catch (err) {
    next(err);
  }
}

export async function createStop(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stop = await stopService.createStop(getParam(req.params.id, 'id'), req.body);
    res.status(201).json({ stop });
  } catch (err) {
    next(err);
  }
}

export async function updateStop(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stop = await stopService.updateStop(
      getParam(req.params.id, 'id'),
      getParam(req.params.stopId, 'stopId'),
      req.body
    );
    res.status(200).json({ stop });
  } catch (err) {
    next(err);
  }
}

export async function deleteStop(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await stopService.deleteStop(
      getParam(req.params.id, 'id'),
      getParam(req.params.stopId, 'stopId')
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function reorderStops(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const stops = await stopService.reorderStops(
      getParam(req.params.id, 'id'),
      req.body.stopIds
    );
    res.status(200).json({ stops });
  } catch (err) {
    next(err);
  }
}
