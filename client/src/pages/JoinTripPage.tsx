import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { joinTripApi } from '../api/trips';
import { getApiErrorMessage } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { Button, Card, CardSkeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { extractInviteCode } from '../utils/invite';

export function JoinTripPage() {
  const { inviteCode } = useParams<{ inviteCode: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const attemptedRef = useRef<string | null>(null);

  const cleanCode = extractInviteCode(inviteCode ?? '');

  const joinMutation = useMutation({
    mutationFn: (code: string) => joinTripApi(code),
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
      navigate(`/trips/${res.trip.id}`, {
        replace: true,
        state: res.alreadyMember
          ? { notice: res.message || "You're already in this trip" }
          : undefined
      });
    },
    onError: (err) => setError(getApiErrorMessage(err))
  });

  useEffect(() => {
    if (!authLoading && user && cleanCode && attemptedRef.current !== cleanCode) {
      attemptedRef.current = cleanCode;
      joinMutation.mutate(cleanCode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user, cleanCode]);

  if (authLoading) {
    return (
      <div className="mx-auto max-w-md py-8">
        <CardSkeleton lines={3} />
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={{ from: `/join/${cleanCode || inviteCode || ''}` }}
        replace
      />
    );
  }

  return (
    <div className="mx-auto max-w-md py-8">
      <Card className="space-y-4">
        <h1 className="text-lg font-semibold text-slate-900">Joining Trip...</h1>
        {error ? (
          <>
            <ErrorBanner message={error} />
            <Link to="/dashboard">
              <Button variant="secondary">Go to Dashboard</Button>
            </Link>
          </>
        ) : (
          <p className="text-sm text-slate-500">
            Joining trip with invite code <span className="font-mono font-semibold">{cleanCode}</span>...
          </p>
        )}
      </Card>
    </div>
  );
}
