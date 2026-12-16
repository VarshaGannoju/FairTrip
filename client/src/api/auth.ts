import { apiClient } from './client';
import type { User } from '../types';

export async function registerApi(payload: {
  name: string;
  email: string;
  password: string;
  upiId?: string;
}): Promise<User> {
  const { data } = await apiClient.post<{ user: User }>('/auth/register', payload);
  return data.user;
}

export async function loginApi(payload: {
  email: string;
  password: string;
}): Promise<User> {
  const { data } = await apiClient.post<{ user: User }>('/auth/login', payload);
  return data.user;
}

export async function logoutApi(): Promise<void> {
  await apiClient.post('/auth/logout');
}

export async function getMeApi(): Promise<User> {
  const { data } = await apiClient.get<{ user: User }>('/auth/me');
  return data.user;
}

export async function updateProfileApi(payload: {
  name?: string;
  upiId?: string | null;
}): Promise<User> {
  const { data } = await apiClient.patch<{ user: User }>('/auth/me', payload);
  return data.user;
}
