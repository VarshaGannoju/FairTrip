import type { NextFunction, Request, Response } from 'express';
import { getParam } from '../lib/errors.js';
import * as memberService from '../services/member.service.js';

export async function listMembers(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const members = await memberService.listTripMembers(getParam(req.params.id, 'id'));
    res.status(200).json({ members });
  } catch (err) {
    next(err);
  }
}

export async function inviteMember(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const member = await memberService.inviteMemberByEmail(
      getParam(req.params.id, 'id'),
      req.body
    );
    res.status(201).json({ member });
  } catch (err) {
    next(err);
  }
}

export async function updateMember(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const member = await memberService.updateMemberDates(
      getParam(req.params.id, 'id'),
      getParam(req.params.memberId, 'memberId'),
      req.body
    );
    res.status(200).json({ member });
  } catch (err) {
    next(err);
  }
}

export async function removeMember(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await memberService.removeTripMember(
      getParam(req.params.id, 'id'),
      getParam(req.params.memberId, 'memberId')
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
