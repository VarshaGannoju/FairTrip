import { API_BASE_URL, apiClient } from './client';
import type { TripDetail, TripListItem, TripMember, TripSummary } from '../types';

export async function listTripsApi(): Promise<TripListItem[]> {
  const { data } = await apiClient.get<{ trips: TripListItem[] }>('/trips');
  return data.trips;
}

export async function createTripApi(payload: {
  name: string;
  startDate: string;
  endDate: string;
  currency?: string;
}): Promise<TripDetail> {
  const { data } = await apiClient.post<{ trip: TripDetail }>('/trips', payload);
  return data.trip;
}

export async function getTripDetailApi(tripId: string): Promise<{
  trip: TripDetail;
  currentMembership: TripMember;
}> {
  const { data } = await apiClient.get<{
    trip: TripDetail;
    currentMembership: TripMember;
  }>(`/trips/${tripId}`);
  return data;
}

export async function updateTripApi(
  tripId: string,
  payload: { name?: string; startDate?: string; endDate?: string; currency?: string }
): Promise<TripDetail> {
  const { data } = await apiClient.patch<{ trip: TripDetail }>(`/trips/${tripId}`, payload);
  return data.trip;
}

export async function deleteTripApi(tripId: string): Promise<void> {
  await apiClient.delete(`/trips/${tripId}`);
}

export async function joinTripApi(inviteCode: string): Promise<{
  trip: { id: string; name: string };
  alreadyMember: boolean;
  message?: string;
}> {
  const { data } = await apiClient.post<{
    trip: { id: string; name: string };
    alreadyMember: boolean;
    message?: string;
  }>('/trips/join', { inviteCode });
  return data;
}

export async function getTripSummaryApi(tripId: string): Promise<TripSummary> {
  const { data } = await apiClient.get<TripSummary>(`/trips/${tripId}/summary`);
  return data;
}

export function getTripSummaryPdfUrl(tripId: string): string {
  return `${API_BASE_URL}/trips/${tripId}/summary/pdf`;
}

export async function downloadTripSummaryPdfApi(tripId: string, tripName: string): Promise<void> {
  const response = await apiClient.get<Blob>(`/trips/${tripId}/summary/pdf`, {
    responseType: 'blob'
  });
  const url = window.URL.createObjectURL(response.data);
  const link = document.createElement('a');
  const safeName = tripName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  link.href = url;
  link.setAttribute('download', `tripsplit-${safeName || 'summary'}.pdf`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
