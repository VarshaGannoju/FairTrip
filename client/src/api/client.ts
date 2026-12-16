import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

export function getApiErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError(err)) {
    if (!err.response) {
      return 'Unable to reach the TripSplit API server. Please make sure the backend server is running and try again.';
    }
    const data = err.response.data as
      | {
          error?: {
            message?: string;
            details?: Array<{ path?: string; message?: string }>;
          };
        }
      | undefined;

    const firstDetail = data?.error?.details?.[0]?.message;
    if (firstDetail) return firstDetail;
    if (data?.error?.message) return data.error.message;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}
