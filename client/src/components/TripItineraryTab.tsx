import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import L from 'leaflet';
import {
  ArrowDown,
  ArrowUp,
  Bike,
  Bus,
  Car,
  Edit3,
  Footprints,
  MapPin,
  Plane,
  Plus,
  Train,
  Trash2
} from 'lucide-react';
import { MapContainer, Marker, Polyline, Popup, TileLayer } from 'react-leaflet';
import { getApiErrorMessage } from '../api/client';
import {
  createStopApi,
  deleteStopApi,
  reorderStopsApi,
  updateStopApi
} from '../api/stops';
import type { Stop, TravelMode } from '../types';
import { formatDateShort, formatDateTimeShort, toDateTimeLocalValue } from '../utils/dates';
import { formatPaise } from '../utils/money';
import { EmptyState } from './EmptyState';
import { ErrorBanner } from './ErrorBanner';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Input,
  Modal,
  Select,
  useToast
} from './ui';

const TRAVEL_MODES: TravelMode[] = ['car', 'bus', 'train', 'flight', 'bike', 'walk'];

function TravelModeIcon({ mode }: { mode: TravelMode }) {
  const cls = 'h-3.5 w-3.5';
  switch (mode) {
    case 'flight':
      return <Plane className={cls} />;
    case 'train':
      return <Train className={cls} />;
    case 'bus':
      return <Bus className={cls} />;
    case 'bike':
      return <Bike className={cls} />;
    case 'walk':
      return <Footprints className={cls} />;
    default:
      return <Car className={cls} />;
  }
}

function createNumberedMarkerIcon(index: number): L.DivIcon {
  return L.divIcon({
    className: 'custom-stop-marker',
    html: `<div style="background:#0F766E;color:#fff;width:26px;height:26px;border-radius:9999px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(15,23,42,0.35);">${index + 1}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13]
  });
}

export function TripItineraryTab({
  tripId,
  currency,
  stops,
  daySpend = []
}: {
  tripId: string;
  currency: string;
  stops: Stop[];
  daySpend?: Array<{ date: string; amountPaise: number }>;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStopId, setEditingStopId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Stop | null>(null);
  const [name, setName] = useState('');
  const [lat, setLat] = useState('15.4909');
  const [lng, setLng] = useState('73.8278');
  const [arrivalAt, setArrivalAt] = useState('');
  const [departureAt, setDepartureAt] = useState('');
  const [travelMode, setTravelMode] = useState<TravelMode>('car');
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingStopId(null);
    setName('');
    setLat('15.4909');
    setLng('73.8278');
    setArrivalAt('');
    setDepartureAt('');
    setTravelMode('car');
    setModalOpen(false);
    setError(null);
  };

  const openAdd = () => {
    setEditingStopId(null);
    setName('');
    setLat('15.4909');
    setLng('73.8278');
    setArrivalAt('');
    setDepartureAt('');
    setTravelMode('car');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (stop: Stop) => {
    setEditingStopId(stop.id);
    setName(stop.name);
    setLat(String(stop.lat));
    setLng(String(stop.lng));
    setArrivalAt(toDateTimeLocalValue(stop.arrivalAt));
    setDepartureAt(toDateTimeLocalValue(stop.departureAt));
    setTravelMode(stop.travelMode);
    setError(null);
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        lat: Number(lat),
        lng: Number(lng),
        arrivalAt: new Date(arrivalAt).toISOString(),
        departureAt: new Date(departureAt).toISOString(),
        travelMode
      };
      return editingStopId
        ? updateStopApi(tripId, editingStopId, payload)
        : createStopApi(tripId, payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', tripId] });
      toast(editingStopId ? 'Stop updated.' : 'Stop added to itinerary.', 'success');
      resetForm();
    },
    onError: (err) => setError(getApiErrorMessage(err))
  });

  const deleteMutation = useMutation({
    mutationFn: (stopId: string) => deleteStopApi(tripId, stopId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', tripId] });
      toast('Stop removed.', 'info');
      setDeleteTarget(null);
    },
    onError: (err) => {
      setDeleteTarget(null);
      setError(getApiErrorMessage(err));
    }
  });

  const reorderMutation = useMutation({
    mutationFn: (stopIds: string[]) => reorderStopsApi(tripId, stopIds),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', tripId] });
      toast('Route order updated.', 'success');
    },
    onError: (err) => setError(getApiErrorMessage(err))
  });

  const moveStop = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stops.length) return;
    const nextOrder = [...stops];
    const [moved] = nextOrder.splice(index, 1);
    if (!moved) return;
    nextOrder.splice(target, 0, moved);
    reorderMutation.mutate(nextOrder.map((s) => s.id));
  };

  const daySpendMap = useMemo(
    () => new Map(daySpend.map((d) => [d.date, d.amountPaise])),
    [daySpend]
  );

  // Group stops by arrival calendar day (YYYY-MM-DD) preserving orderIndex
  const groupedDays = useMemo(() => {
    const groups: Array<{
      dateKey: string;
      stops: Array<{ stop: Stop; index: number }>;
      dayTotalPaise: number;
    }> = [];
    const byDay = new Map<string, Array<{ stop: Stop; index: number }>>();

    stops.forEach((stop, index) => {
      const dateKey = stop.arrivalAt.slice(0, 10);
      const list = byDay.get(dateKey) ?? [];
      list.push({ stop, index });
      byDay.set(dateKey, list);
    });

    for (const [dateKey, items] of byDay.entries()) {
      groups.push({
        dateKey,
        stops: items,
        dayTotalPaise: daySpendMap.get(dateKey) ?? 0
      });
    }
    return groups;
  }, [stops, daySpendMap]);

  const routePositions: [number, number][] = stops.map((s) => [s.lat, s.lng]);
  const center: [number, number] = routePositions[0] ?? [15.4909, 73.8278];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Itinerary & Route Map</h3>
          <p className="text-sm text-slate-500">
            Day-by-day timeline beside your route map, with spend per stop and per day.
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4" />
          <span>Add Stop</span>
        </Button>
      </div>

      <ErrorBanner message={error} />

      {stops.length === 0 ? (
        <EmptyState
          icon={<MapPin className="h-5 w-5" />}
          title="No stops added yet"
          description="Add your first destination to plot the route on OpenStreetMap and track spend per stop."
          action={<Button onClick={openAdd}>Add First Stop</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Day-by-day Timeline (Left on desktop, stacked below/above on mobile) */}
          <div className="space-y-5 lg:col-span-7">
            {groupedDays.map((group) => (
              <div key={group.dateKey} className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-brand-800">
                    {formatDateShort(group.dateKey)}
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    Day spend:{' '}
                    <span className="font-semibold text-slate-900">
                      {formatPaise(group.dayTotalPaise, currency)}
                    </span>
                  </span>
                </div>

                <div className="relative space-y-3 pl-4 before:absolute before:bottom-3 before:left-[11px] before:top-3 before:w-0.5 before:bg-slate-200">
                  {group.stops.map(({ stop, index }) => (
                    <Card key={stop.id} padding="sm" className="relative">
                      <span className="absolute -left-[22px] top-4 flex h-6 w-6 items-center justify-center rounded-full bg-brand-700 text-[11px] font-bold text-white ring-4 ring-canvas">
                        {index + 1}
                      </span>

                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold text-slate-900">{stop.name}</h4>
                            <Badge variant="neutral" className="capitalize">
                              <TravelModeIcon mode={stop.travelMode} />
                              <span>{stop.travelMode}</span>
                            </Badge>
                            <Badge variant="teal">
                              {formatPaise(stop.totalExpensePaise ?? 0, currency)}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500">
                            {formatDateTimeShort(stop.arrivalAt)} →{' '}
                            {formatDateTimeShort(stop.departureAt)}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Move ${stop.name} up`}
                            disabled={index === 0 || reorderMutation.isPending}
                            onClick={() => moveStop(index, -1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Move ${stop.name} down`}
                            disabled={index === stops.length - 1 || reorderMutation.isPending}
                            onClick={() => moveStop(index, 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Edit ${stop.name}`}
                            onClick={() => openEdit(stop)}
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${stop.name}`}
                            onClick={() => setDeleteTarget(stop)}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            ))}

            {daySpend.length > 0 && (
              <Card padding="none">
                <div className="border-b border-slate-100 px-4 py-3">
                  <h4 className="text-sm font-semibold text-slate-900">Spend per Day</h4>
                </div>
                <table className="min-w-full divide-y divide-slate-100 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Date</th>
                      <th className="px-4 py-2.5 text-right">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {daySpend.map((d) => (
                      <tr key={d.date}>
                        <td className="px-4 py-2.5 text-xs font-medium text-slate-700">
                          {formatDateShort(d.date)}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-semibold text-slate-900">
                          {formatPaise(d.amountPaise, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            )}
          </div>

          {/* Map (Right on desktop, sticky) */}
          <div className="lg:col-span-5">
            <Card padding="none" className="overflow-hidden lg:sticky lg:top-20">
              <div className="border-b border-slate-100 px-4 py-3">
                <h4 className="text-sm font-semibold text-slate-900">Route Map</h4>
              </div>
              <div className="h-72 w-full lg:h-[460px]">
                <MapContainer center={center} zoom={10} className="h-full w-full">
                  <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {routePositions.length > 1 && (
                    <Polyline positions={routePositions} color="#0F766E" weight={3.5} />
                  )}
                  {stops.map((stop, idx) => (
                    <Marker
                      key={stop.id}
                      position={[stop.lat, stop.lng]}
                      icon={createNumberedMarkerIcon(idx)}
                    >
                      <Popup>
                        <div className="text-xs">
                          <p className="font-semibold">
                            #{idx + 1} {stop.name}
                          </p>
                          <p className="capitalize">Mode: {stop.travelMode}</p>
                          <p>Spend: {formatPaise(stop.totalExpensePaise ?? 0, currency)}</p>
                        </div>
                      </Popup>
                    </Marker>
                  ))}
                </MapContainer>
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Add / Edit Stop Modal */}
      <Modal
        open={modalOpen}
        onClose={resetForm}
        title={editingStopId ? 'Edit Stop' : 'Add Stop'}
        subtitle="Enter destination coordinates, arrival/departure times, and travel mode."
        maxWidthClass="max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <ErrorBanner message={error} />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Place Name"
              type="text"
              placeholder="e.g. Baga Beach"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Select
              label="Travel Mode"
              value={travelMode}
              onChange={(e) => setTravelMode(e.target.value as TravelMode)}
            >
              {TRAVEL_MODES.map((m) => (
                <option key={m} value={m}>
                  {m.charAt(0).toUpperCase() + m.slice(1)}
                </option>
              ))}
            </Select>
            <Input
              label="Latitude"
              type="number"
              step="any"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              required
            />
            <Input
              label="Longitude"
              type="number"
              step="any"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              required
            />
            <Input
              label="Arrival"
              type="datetime-local"
              value={arrivalAt}
              onChange={(e) => setArrivalAt(e.target.value)}
              required
            />
            <Input
              label="Departure"
              type="datetime-local"
              value={departureAt}
              onChange={(e) => setDepartureAt(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={resetForm}>
              Cancel
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              {editingStopId ? 'Save Stop' : 'Add Stop'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Stop?"
        message={`Remove "${deleteTarget?.name}" from the itinerary? Expenses tagged to this stop will remain on the trip.`}
        confirmLabel="Delete Stop"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
