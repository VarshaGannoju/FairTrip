import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  Calendar,
  LayoutDashboard,
  Map as MapIcon,
  Receipt,
  Share2,
  Users
} from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getApiErrorMessage } from '../api/client';
import { listExpensesApi } from '../api/expenses';
import { getSettlementPlanApi } from '../api/settlements';
import { listStopsApi } from '../api/stops';
import { getTripDetailApi, getTripSummaryApi } from '../api/trips';
import { ErrorBanner } from '../components/ErrorBanner';
import { TripExpensesTab } from '../components/TripExpensesTab';
import { TripItineraryTab } from '../components/TripItineraryTab';
import { TripMembersTab } from '../components/TripMembersTab';
import { TripOverviewTab } from '../components/TripOverviewTab';
import { TripSettleUpTab } from '../components/TripSettleUpTab';
import { TripSummaryTab } from '../components/TripSummaryTab';
import { Badge, Button, CardSkeleton, Tabs, useToast } from '../components/ui';
import type { TabItem } from '../components/ui';
import { formatDateShort } from '../utils/dates';

type TabKey = 'overview' | 'itinerary' | 'members' | 'expenses' | 'settle' | 'summary';

const TABS: Array<TabItem<TabKey>> = [
  { key: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
  { key: 'itinerary', label: 'Itinerary', icon: <MapIcon className="h-4 w-4" /> },
  { key: 'members', label: 'Members', icon: <Users className="h-4 w-4" /> },
  { key: 'expenses', label: 'Expenses', icon: <Receipt className="h-4 w-4" /> },
  { key: 'settle', label: 'Settle Up', icon: <ArrowLeftRight className="h-4 w-4" /> },
  { key: 'summary', label: 'Summary', icon: <BarChart3 className="h-4 w-4" /> }
];

export function TripDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { toast } = useToast();
  const notice = (location.state as { notice?: string } | null)?.notice;
  const tripId = id!;
  const [activeTab, setActiveTab] = useState<TabKey>('overview');

  const detailQuery = useQuery({
    queryKey: ['trip', tripId, 'detail'],
    queryFn: () => getTripDetailApi(tripId),
    enabled: Boolean(tripId)
  });

  const stopsQuery = useQuery({
    queryKey: ['trip', tripId, 'stops'],
    queryFn: () => listStopsApi(tripId),
    enabled: Boolean(tripId)
  });

  const expensesQuery = useQuery({
    queryKey: ['trip', tripId, 'expenses'],
    queryFn: () => listExpensesApi(tripId),
    enabled: Boolean(tripId)
  });

  const settlementsQuery = useQuery({
    queryKey: ['trip', tripId, 'settlements'],
    queryFn: () => getSettlementPlanApi(tripId),
    enabled: Boolean(tripId)
  });

  const summaryQuery = useQuery({
    queryKey: ['trip', tripId, 'summary'],
    queryFn: () => getTripSummaryApi(tripId),
    enabled: Boolean(tripId)
  });

  if (detailQuery.isLoading) {
    return (
      <div className="space-y-4">
        <CardSkeleton lines={2} />
        <CardSkeleton lines={4} />
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="space-y-4">
        <ErrorBanner message={getApiErrorMessage(detailQuery.error, 'Could not load trip')} />
        <Link to="/dashboard">
          <Button variant="secondary">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to My Trips</span>
          </Button>
        </Link>
      </div>
    );
  }

  const { trip, currentMembership } = detailQuery.data;
  const stops = stopsQuery.data ?? trip.stops;
  const expenses = expensesQuery.data ?? [];

  const copyInviteLink = async () => {
    const inviteUrl = `${window.location.origin}/join/${trip.inviteCode}`;
    await navigator.clipboard.writeText(inviteUrl);
    toast(`Invite link copied (${trip.inviteCode}).`, 'success');
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-medium text-brand-900">
          {notice}
        </div>
      )}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-brand-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>My Trips</span>
          </Link>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{trip.name}</h1>
            <Badge variant={currentMembership.role === 'OWNER' ? 'teal' : 'neutral'}>
              {currentMembership.role === 'OWNER' ? 'Owner' : 'Member'}
            </Badge>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {formatDateShort(trip.startDate)} → {formatDateShort(trip.endDate)}
            </span>
            <span>·</span>
            <span>{trip.currency}</span>
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={copyInviteLink} className="self-start sm:self-auto">
          <Share2 className="h-3.5 w-3.5" />
          <span>Invite ({trip.inviteCode})</span>
        </Button>
      </div>

      <Tabs items={TABS} activeKey={activeTab} onChange={setActiveTab} />

      {activeTab === 'overview' && (
        <TripOverviewTab
          trip={trip}
          currentMembership={currentMembership}
          expenses={expenses}
          summary={summaryQuery.data}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />
      )}

      {activeTab === 'itinerary' && (
        <TripItineraryTab
          tripId={trip.id}
          currency={trip.currency}
          stops={stops}
          daySpend={summaryQuery.data?.daySpend ?? []}
        />
      )}

      {activeTab === 'members' && (
        <TripMembersTab trip={trip} currentMembership={currentMembership} />
      )}

      {activeTab === 'expenses' && (
        <TripExpensesTab
          tripId={trip.id}
          currency={trip.currency}
          tripStartDate={trip.startDate}
          tripEndDate={trip.endDate}
          members={trip.members}
          stops={stops}
          expenses={expenses}
        />
      )}

      {activeTab === 'settle' &&
        (settlementsQuery.isLoading ? (
          <CardSkeleton lines={4} />
        ) : settlementsQuery.data ? (
          <TripSettleUpTab
            tripId={trip.id}
            plan={settlementsQuery.data}
            currentMembership={currentMembership}
          />
        ) : (
          <ErrorBanner message={getApiErrorMessage(settlementsQuery.error)} />
        ))}

      {activeTab === 'summary' &&
        (summaryQuery.isLoading ? (
          <CardSkeleton lines={4} />
        ) : summaryQuery.data ? (
          <TripSummaryTab summary={summaryQuery.data} />
        ) : (
          <ErrorBanner message={getApiErrorMessage(summaryQuery.error)} />
        ))}
    </div>
  );
}
