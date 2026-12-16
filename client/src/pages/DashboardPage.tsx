import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Compass, Plus, UserPlus, Users } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { getApiErrorMessage } from '../api/client';
import { createTripApi, getTripSummaryApi, joinTripApi, listTripsApi } from '../api/trips';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import {
  AvatarGroup,
  Badge,
  Button,
  Card,
  CardSkeleton,
  Input,
  Modal,
  Skeleton,
  useToast
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { formatDateShort } from '../utils/dates';
import { extractInviteCode } from '../utils/invite';
import { formatPaise, formatSignedPaise } from '../utils/money';

const createTripSchema = z
  .object({
    name: z.string().min(2, 'Trip name must be at least 2 characters'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    currency: z.string().min(3).max(5).default('INR')
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'End date must be on or after start date',
    path: ['endDate']
  });

type CreateTripForm = z.infer<typeof createTripSchema>;

export function DashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [alreadyMemberTrip, setAlreadyMemberTrip] = useState<{
    id: string;
    name: string;
    message: string;
  } | null>(null);

  const { data: trips, isLoading, isError, error: queryError } = useQuery({
    queryKey: ['trips'],
    queryFn: listTripsApi
  });

  const summaryQueries = useQueries({
    queries: (trips ?? []).map((t) => ({
      queryKey: ['trip', t.id, 'summary'],
      queryFn: () => getTripSummaryApi(t.id),
      staleTime: 30_000
    }))
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting }
  } = useForm<CreateTripForm>({
    resolver: zodResolver(createTripSchema),
    defaultValues: { currency: 'INR' }
  });

  const createMutation = useMutation({
    mutationFn: createTripApi,
    onSuccess: (trip) => {
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
      reset();
      setCreateOpen(false);
      setCreateError(null);
      toast(`Trip "${trip.name}" created.`, 'success');
      navigate(`/trips/${trip.id}`);
    },
    onError: (err) => setCreateError(getApiErrorMessage(err))
  });

  const joinMutation = useMutation({
    mutationFn: joinTripApi,
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
      setInviteInput('');
      setJoinError(null);
      if (res.alreadyMember) {
        setJoinOpen(false);
        setAlreadyMemberTrip({
          id: res.trip.id,
          name: res.trip.name,
          message: res.message || "You're already in this trip"
        });
        toast(res.message || "You're already in this trip", 'info');
        return;
      }
      setAlreadyMemberTrip(null);
      setJoinOpen(false);
      toast(`Joined "${res.trip.name}"!`, 'success');
      navigate(`/trips/${res.trip.id}`);
    },
    onError: (err) => {
      setAlreadyMemberTrip(null);
      setJoinError(getApiErrorMessage(err));
    }
  });

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractInviteCode(inviteInput);
    if (!extracted) {
      setJoinError('Invite code is required');
      return;
    }
    setJoinError(null);
    setAlreadyMemberTrip(null);
    joinMutation.mutate(extracted);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Trips</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track shared itineraries, split stays fairly, and settle balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            onClick={() => {
              setJoinError(null);
              setJoinOpen(true);
            }}
          >
            <UserPlus className="h-4 w-4" />
            <span>Join Trip</span>
          </Button>
          <Button
            onClick={() => {
              setCreateError(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>Create Trip</span>
          </Button>
        </div>
      </div>

      <ErrorBanner message={isError ? getApiErrorMessage(queryError) : null} />

      {alreadyMemberTrip && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-900">
          <span>
            {alreadyMemberTrip.message} ({alreadyMemberTrip.name}).
          </span>
          <Link
            to={`/trips/${alreadyMemberTrip.id}`}
            className="font-semibold text-brand-800 underline"
          >
            Open trip →
          </Link>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CardSkeleton lines={4} />
          <CardSkeleton lines={4} />
        </div>
      ) : !trips || trips.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-5 w-5" />}
          title="No trips yet"
          description="Create your first group trip or join a friend's trip using an invite code or link."
          action={
            <div className="flex flex-wrap justify-center gap-2.5">
              <Button variant="secondary" onClick={() => setJoinOpen(true)}>
                Join Trip
              </Button>
              <Button onClick={() => setCreateOpen(true)}>Create Trip</Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {trips.map((trip, index) => {
            const summaryQuery = summaryQueries[index];
            const summary = summaryQuery?.data;
            const memberNames = summary?.memberSpend.map((m) => m.name) ?? [];
            const myRecord = summary?.memberSpend.find((m) => m.userId === user?.id);
            const myBalancePaise = myRecord?.outstandingPaise ?? null;

            return (
              <Link key={trip.id} to={`/trips/${trip.id}`} className="group block">
                <Card className="h-full transition-shadow group-hover:shadow-md">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold text-slate-900 group-hover:text-brand-800">
                        {trip.name}
                      </h2>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {formatDateShort(trip.startDate)} → {formatDateShort(trip.endDate)}
                        </span>
                      </p>
                    </div>
                    <Badge variant={trip.role === 'OWNER' ? 'teal' : 'neutral'}>
                      {trip.role === 'OWNER' ? 'Owner' : 'Member'}
                    </Badge>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
                    <div className="flex items-center gap-2">
                      {summaryQuery?.isLoading ? (
                        <Skeleton className="h-7 w-20 rounded-full" />
                      ) : memberNames.length > 0 ? (
                        <AvatarGroup names={memberNames} />
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Users className="h-3.5 w-3.5" />
                          {trip.memberCount} members
                        </span>
                      )}
                      <span className="text-xs text-slate-500">
                        · {trip.stopCount} stops
                      </span>
                    </div>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                      {trip.inviteCode}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Total Spend
                      </p>
                      <p className="mt-0.5 text-sm font-bold text-slate-900">
                        {formatPaise(trip.totalSpendPaise, trip.currency)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        My Balance
                      </p>
                      {summaryQuery?.isLoading || myBalancePaise === null ? (
                        <Skeleton className="mt-1 h-4 w-20" />
                      ) : myBalancePaise > 0 ? (
                        <p className="mt-0.5 text-sm font-bold text-emerald-700">
                          {formatSignedPaise(myBalancePaise, trip.currency)}
                        </p>
                      ) : myBalancePaise < 0 ? (
                        <p className="mt-0.5 text-sm font-bold text-rose-700">
                          {formatSignedPaise(myBalancePaise, trip.currency)}
                        </p>
                      ) : (
                        <p className="mt-0.5 text-sm font-semibold text-slate-600">Settled</p>
                      )}
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Create Trip Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Trip"
        subtitle="Set your trip dates and invite friends once created."
        maxWidthClass="max-w-lg"
      >
        <form
          onSubmit={handleSubmit((values) => {
            setCreateError(null);
            return createMutation.mutateAsync(values);
          })}
          className="space-y-4"
        >
          <ErrorBanner message={createError} />

          <Input
            label="Trip Name"
            type="text"
            placeholder="e.g. Manali Road Trip"
            error={errors.name?.message}
            {...register('name')}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Start Date"
              type="date"
              error={errors.startDate?.message}
              {...register('startDate')}
            />
            <Input
              label="End Date"
              type="date"
              error={errors.endDate?.message}
              {...register('endDate')}
            />
          </div>

          <Input
            label="Currency"
            type="text"
            maxLength={5}
            error={errors.currency?.message}
            {...register('currency')}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting || createMutation.isPending}>
              Create Trip
            </Button>
          </div>
        </form>
      </Modal>

      {/* Join Trip Modal */}
      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title="Join a Friend's Trip"
        subtitle="Paste an invite code or a full invite link."
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleJoinSubmit} className="space-y-4">
          <ErrorBanner message={joinError} />

          <Input
            label="Invite Code or Link"
            type="text"
            className="font-mono"
            placeholder="e.g. GOA2026 or http://localhost:5173/join/GOA2026"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
            autoFocus
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setJoinOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              loading={joinMutation.isPending}
              disabled={!extractInviteCode(inviteInput)}
            >
              Join Trip
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
