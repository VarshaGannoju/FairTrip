import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Copy,
  Edit3,
  Receipt,
  Settings,
  Trash2,
  Wallet
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { deleteTripApi, updateTripApi } from '../api/trips';
import { ErrorBanner } from './ErrorBanner';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  useToast
} from './ui';
import type { Expense, TripDetail, TripMember, TripSummary } from '../types';
import { formatDateShort, toDateInputValue } from '../utils/dates';
import { formatPaise, formatSignedPaise } from '../utils/money';

export function TripOverviewTab({
  trip,
  currentMembership,
  expenses,
  summary,
  onNavigateTab
}: {
  trip: TripDetail;
  currentMembership: TripMember;
  expenses: Expense[];
  summary?: TripSummary;
  onNavigateTab: (tab: 'expenses' | 'settle' | 'itinerary') => void;
}) {
  const isOwner = currentMembership.role === 'OWNER';
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [editing, setEditing] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [name, setName] = useState(trip.name);
  const [startDate, setStartDate] = useState(toDateInputValue(trip.startDate));
  const [endDate, setEndDate] = useState(toDateInputValue(trip.endDate));
  const [currency, setCurrency] = useState(trip.currency);
  const [error, setError] = useState<string | null>(null);

  const inviteUrl = `${window.location.origin}/join/${trip.inviteCode}`;
  const totalSpendPaise =
    summary?.totalSpendPaise ?? expenses.reduce((sum, e) => sum + e.amountPaise, 0);
  const myRecord = summary?.memberSpend.find((m) => m.memberId === currentMembership.id);
  const mySharePaise = myRecord?.owedPaise ?? 0;
  const myBalancePaise = myRecord?.outstandingPaise ?? 0;

  const updateMutation = useMutation({
    mutationFn: () => updateTripApi(trip.id, { name, startDate, endDate, currency }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', trip.id] });
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
      setEditing(false);
      setError(null);
      toast('Trip details updated.', 'success');
    },
    onError: (err) => setError(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteTripApi(trip.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trips'] });
      toast(`Deleted "${trip.name}".`, 'info');
      navigate('/dashboard');
    },
    onError: (err) => {
      setConfirmDeleteOpen(false);
      setError(getApiErrorMessage(err));
    }
  });

  const copyInvite = async () => {
    await navigator.clipboard.writeText(inviteUrl);
    toast('Invite link copied to clipboard.', 'success');
  };

  const recentExpenses = expenses.slice(0, 5);

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} />

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Spend
            </span>
            <Wallet className="h-4 w-4 text-brand-700" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatPaise(totalSpendPaise, trip.currency)}
          </p>
          <p className="text-xs text-slate-500">
            Across {expenses.length} expenses · {trip.members.length} members
          </p>
        </Card>

        <Card className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              My Share
            </span>
            <Receipt className="h-4 w-4 text-coral-500" />
          </div>
          <p className="text-2xl font-bold text-slate-900">
            {formatPaise(mySharePaise, trip.currency)}
          </p>
          <p className="text-xs text-slate-500">
            You paid {formatPaise(myRecord?.paidPaise ?? 0, trip.currency)}
          </p>
        </Card>

        <Card className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              My Balance
            </span>
            {myBalancePaise > 0 ? (
              <Badge variant="green">You get back</Badge>
            ) : myBalancePaise < 0 ? (
              <Badge variant="red">You owe</Badge>
            ) : (
              <Badge variant="neutral">Settled</Badge>
            )}
          </div>
          <p
            className={`text-2xl font-bold ${
              myBalancePaise > 0
                ? 'text-emerald-700'
                : myBalancePaise < 0
                  ? 'text-rose-700'
                  : 'text-slate-700'
            }`}
          >
            {formatSignedPaise(myBalancePaise, trip.currency)}
          </p>
          <button
            type="button"
            onClick={() => onNavigateTab('settle')}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
          >
            <span>Open Settle Up</span>
            <ArrowRight className="h-3 w-3" />
          </button>
        </Card>
      </div>

      {/* Recent Expenses */}
      <Card padding="none">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Recent Expenses</h3>
            <p className="text-xs text-slate-500">Latest activity logged on this trip</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('expenses')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline"
          >
            <span>View all</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentExpenses.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No expenses logged yet. Head to the Expenses tab to add your first expense.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentExpenses.map((exp) => (
              <li
                key={exp.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900">{exp.title}</p>
                  <p className="text-xs text-slate-500">
                    {formatDateShort(exp.date)} · Paid by{' '}
                    {exp.payers.map((p) => p.member.user.name).join(', ')}
                  </p>
                </div>
                <div className="flex items-center gap-2.5">
                  <Badge variant="neutral" className="capitalize">
                    {exp.category}
                  </Badge>
                  <span className="font-semibold text-slate-900">
                    {formatPaise(exp.amountPaise, trip.currency)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Invite Friends */}
      <Card>
        <h3 className="text-sm font-semibold text-slate-900">Share Invite Link</h3>
        <p className="mt-1 text-xs text-slate-500">
          Anyone with this code or link can join the trip and track shared expenses.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          <span className="inline-flex items-center justify-center rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 font-mono text-sm font-bold text-brand-800">
            {trip.inviteCode}
          </span>
          <input
            type="text"
            readOnly
            aria-label="Shareable invite URL"
            value={inviteUrl}
            className="w-full flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
          />
          <Button variant="secondary" onClick={copyInvite} className="shrink-0">
            <Copy className="h-3.5 w-3.5" />
            <span>Copy Link</span>
          </Button>
        </div>
      </Card>

      {/* Owner Settings */}
      {isOwner && (
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Settings className="h-4 w-4 text-slate-500" />
              <h3 className="text-sm font-semibold text-slate-900">Trip Settings (Owner)</h3>
            </div>
            {!editing && (
              <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Trip</span>
              </Button>
            )}
          </div>

          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMutation.mutate();
              }}
              className="grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <Input
                label="Trip Name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Currency"
                type="text"
                value={currency}
                onChange={(e) => setCurrency(e.target.value.toUpperCase())}
                maxLength={5}
                required
              />
              <Input
                label="Start Date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <Input
                label="End Date"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" loading={updateMutation.isPending}>
                  Save Changes
                </Button>
                <Button variant="secondary" onClick={() => setEditing(false)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <p className="text-xs text-slate-500">
                Permanently delete this trip along with all stops, expenses, and settlements.
              </p>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Trip</span>
              </Button>
            </div>
          )}
        </Card>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete Trip?"
        message={`Are you sure you want to permanently delete "${trip.name}"? All stops, expenses, and settlement history will be lost.`}
        confirmLabel="Delete Trip"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
