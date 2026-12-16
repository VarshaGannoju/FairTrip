import type { NextFunction, Request, Response } from 'express';
import { getParam } from '../lib/errors.js';
import * as expenseService from '../services/expense.service.js';

export async function listExpenses(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const expenses = await expenseService.listExpenses(getParam(req.params.id, 'id'));
    res.status(200).json({ expenses });
  } catch (err) {
    next(err);
  }
}

export async function createExpense(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const expense = await expenseService.createExpense(
      getParam(req.params.id, 'id'),
      req.user!.id,
      req.body
    );
    res.status(201).json({ expense });
  } catch (err) {
    next(err);
  }
}

export async function updateExpense(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const expense = await expenseService.updateExpense(
      getParam(req.params.id, 'id'),
      getParam(req.params.expenseId, 'expenseId'),
      req.body
    );
    res.status(200).json({ expense });
  } catch (err) {
    next(err);
  }
}

export async function deleteExpense(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await expenseService.deleteExpense(
      getParam(req.params.id, 'id'),
      getParam(req.params.expenseId, 'expenseId')
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
