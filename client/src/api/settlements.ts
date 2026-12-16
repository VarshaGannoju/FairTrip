import { apiClient } from './client';
import type { SettlementPlan } from '../types';

export async function getSettlementPlanApi(tripId: string): Promise<SettlementPlan> {
  const { data } = await apiClient.get<SettlementPlan>(`/trips/${tripId}/settlements`);
  return data;
}

export async function markSettlementPaidApi(
  tripId: string,
  payload: { fromMemberId: string; toMemberId: string; amountPaise: number }
): Promise<SettlementPlan> {
  const { data } = await apiClient.post<SettlementPlan>(
    `/trips/${tripId}/settlements`,
    payload
  );
  return data;
}

export async function undoSettlementPaidApi(
  tripId: string,
  settlementId: string
): Promise<SettlementPlan> {
  const { data } = await apiClient.delete<SettlementPlan>(
    `/trips/${tripId}/settlements/${settlementId}`
  );
  return data;
}
