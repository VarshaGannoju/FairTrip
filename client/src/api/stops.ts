import { apiClient } from './client';
import type { Stop, TravelMode } from '../types';

export async function listStopsApi(tripId: string): Promise<Stop[]> {
  const { data } = await apiClient.get<{ stops: Stop[] }>(`/trips/${tripId}/stops`);
  return data.stops;
}

export async function createStopApi(
  tripId: string,
  payload: {
    name: string;
    lat: number;
    lng: number;
    arrivalAt: string;
    departureAt: string;
    travelMode: TravelMode;
  }
): Promise<Stop> {
  const { data } = await apiClient.post<{ stop: Stop }>(`/trips/${tripId}/stops`, payload);
  return data.stop;
}

export async function updateStopApi(
  tripId: string,
  stopId: string,
  payload: Partial<{
    name: string;
    lat: number;
    lng: number;
    arrivalAt: string;
    departureAt: string;
    travelMode: TravelMode;
  }>
): Promise<Stop> {
  const { data } = await apiClient.patch<{ stop: Stop }>(
    `/trips/${tripId}/stops/${stopId}`,
    payload
  );
  return data.stop;
}

export async function deleteStopApi(tripId: string, stopId: string): Promise<void> {
  await apiClient.delete(`/trips/${tripId}/stops/${stopId}`);
}

export async function reorderStopsApi(tripId: string, stopIds: string[]): Promise<Stop[]> {
  const { data } = await apiClient.patch<{ stops: Stop[] }>(
    `/trips/${tripId}/stops/reorder`,
    { stopIds }
  );
  return data.stops;
}
