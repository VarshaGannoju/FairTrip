import { apiClient } from './client';
import type { TripMember } from '../types';

export async function listMembersApi(tripId: string): Promise<TripMember[]> {
  const { data } = await apiClient.get<{ members: TripMember[] }>(`/trips/${tripId}/members`);
  return data.members;
}

export async function inviteMemberApi(
  tripId: string,
  payload: { email: string; joinDate?: string; leaveDate?: string }
): Promise<TripMember> {
  const { data } = await apiClient.post<{ member: TripMember }>(
    `/trips/${tripId}/members`,
    payload
  );
  return data.member;
}

export async function updateMemberDatesApi(
  tripId: string,
  memberId: string,
  payload: { joinDate: string; leaveDate: string }
): Promise<TripMember> {
  const { data } = await apiClient.patch<{ member: TripMember }>(
    `/trips/${tripId}/members/${memberId}`,
    payload
  );
  return data.member;
}

export async function removeMemberApi(tripId: string, memberId: string): Promise<void> {
  await apiClient.delete(`/trips/${tripId}/members/${memberId}`);
}
