import { createContext, useContext, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMeApi, loginApi, logoutApi, registerApi, updateProfileApi } from '../api/auth';
import type { User } from '../types';

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (payload: { email: string; password: string }) => Promise<User>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    upiId?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (payload: { name?: string; upiId?: string | null }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user, isLoading } = useQuery<User | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      try {
        return await getMeApi();
      } catch {
        return null;
      }
    },
    retry: false,
    staleTime: 60_000
  });

  const loginMutation = useMutation({
    mutationFn: loginApi,
    onSuccess: (u) => {
      queryClient.setQueryData(['auth', 'me'], u);
    }
  });

  const registerMutation = useMutation({
    mutationFn: registerApi,
    onSuccess: (u) => {
      queryClient.setQueryData(['auth', 'me'], u);
    }
  });

  const logoutMutation = useMutation({
    mutationFn: logoutApi,
    onSuccess: () => {
      queryClient.setQueryData(['auth', 'me'], null);
      queryClient.clear();
    }
  });

  const updateProfileMutation = useMutation({
    mutationFn: updateProfileApi,
    onSuccess: (u) => {
      queryClient.setQueryData(['auth', 'me'], u);
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
    }
  });

  return (
    <AuthContext.Provider
      value={{
        user: user ?? null,
        isLoading,
        login: loginMutation.mutateAsync,
        register: registerMutation.mutateAsync,
        logout: logoutMutation.mutateAsync,
        updateProfile: updateProfileMutation.mutateAsync
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
