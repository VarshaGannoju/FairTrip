import { apiClient } from './client';
import type { Expense, ExpenseCategory, SplitMethod } from '../types';

export interface ExpensePayload {
  title: string;
  amountPaise: number;
  category: ExpenseCategory;
  date: string;
  stopId?: string | null;
  splitMethod: SplitMethod;
  payers: Array<{ memberId: string; amountPaise: number }>;
  participantIds?: string[];
  exactShares?: Array<{ memberId: string; sharePaise: number }>;
  rangeStart?: string | null;
  rangeEnd?: string | null;
}

export async function listExpensesApi(tripId: string): Promise<Expense[]> {
  const { data } = await apiClient.get<{ expenses: Expense[] }>(`/trips/${tripId}/expenses`);
  return data.expenses;
}

export async function createExpenseApi(
  tripId: string,
  payload: ExpensePayload
): Promise<Expense> {
  const { data } = await apiClient.post<{ expense: Expense }>(
    `/trips/${tripId}/expenses`,
    payload
  );
  return data.expense;
}

export async function updateExpenseApi(
  tripId: string,
  expenseId: string,
  payload: ExpensePayload
): Promise<Expense> {
  const { data } = await apiClient.patch<{ expense: Expense }>(
    `/trips/${tripId}/expenses/${expenseId}`,
    payload
  );
  return data.expense;
}

export async function deleteExpenseApi(tripId: string, expenseId: string): Promise<void> {
  await apiClient.delete(`/trips/${tripId}/expenses/${expenseId}`);
}
