import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { getApiErrorMessage } from '../api/client';
import { createExpenseApi, updateExpenseApi, type ExpensePayload } from '../api/expenses';
import type { Expense, ExpenseCategory, SplitMethod, Stop, TripMember } from '../types';
import { formatDateShort, toDateInputValue } from '../utils/dates';
import { formatPaise, paiseToInputRupees, parseRupeesToPaise } from '../utils/money';
import { previewExpenseSplits } from '../utils/splitPreview';
import { ErrorBanner } from './ErrorBanner';
import { Avatar, Button, Input, Modal, Select, useToast } from './ui';

const CATEGORIES: ExpenseCategory[] = [
  'hotel',
  'food',
  'transport',
  'activities',
  'shopping',
  'other'
];

interface AddExpenseModalProps {
  tripId: string;
  currency: string;
  tripStartDate: string;
  tripEndDate: string;
  members: TripMember[];
  stops: Stop[];
  editingExpense?: Expense | null;
  onClose: () => void;
}

export function AddExpenseModal({
  tripId,
  currency,
  tripStartDate,
  tripEndDate,
  members,
  stops,
  editingExpense,
  onClose
}: AddExpenseModalProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('food');
  const [date, setDate] = useState(toDateInputValue(tripStartDate));
  const [stopId, setStopId] = useState('');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('EQUAL');

  const [multiPayerMode, setMultiPayerMode] = useState(false);
  const [singlePayerId, setSinglePayerId] = useState(members[0]?.id ?? '');
  const [payerInputs, setPayerInputs] = useState<Record<string, string>>({});

  const [participantIds, setParticipantIds] = useState<string[]>(members.map((m) => m.id));
  const [exactInputs, setExactInputs] = useState<Record<string, string>>({});
  const [rangeStart, setRangeStart] = useState(toDateInputValue(tripStartDate));
  const [rangeEnd, setRangeEnd] = useState(toDateInputValue(tripEndDate));
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (editingExpense) {
      setTitle(editingExpense.title);
      setAmountStr(paiseToInputRupees(editingExpense.amountPaise));
      setCategory(editingExpense.category);
      setDate(toDateInputValue(editingExpense.date));
      setStopId(editingExpense.stopId ?? '');
      setSplitMethod(editingExpense.splitMethod);

      if (editingExpense.payers.length > 1) {
        setMultiPayerMode(true);
        const map: Record<string, string> = {};
        for (const p of editingExpense.payers) {
          map[p.memberId] = paiseToInputRupees(p.amountPaise);
        }
        setPayerInputs(map);
      } else {
        setMultiPayerMode(false);
        setSinglePayerId(editingExpense.payers[0]?.memberId ?? members[0]?.id ?? '');
      }

      if (editingExpense.splitMethod === 'EXACT') {
        const map: Record<string, string> = {};
        for (const s of editingExpense.splits) {
          map[s.memberId] = paiseToInputRupees(s.sharePaise);
        }
        setExactInputs(map);
      } else {
        setParticipantIds(
          editingExpense.splits.filter((s) => s.sharePaise > 0).map((s) => s.memberId)
        );
      }

      if (editingExpense.rangeStart) setRangeStart(toDateInputValue(editingExpense.rangeStart));
      if (editingExpense.rangeEnd) setRangeEnd(toDateInputValue(editingExpense.rangeEnd));
    } else {
      setSinglePayerId(members[0]?.id ?? '');
      setParticipantIds(members.map((m) => m.id));
    }
  }, [editingExpense, members]);

  const totalPaise = useMemo(() => parseRupeesToPaise(amountStr) ?? 0, [amountStr]);

  const exactSharesPaise = useMemo(() => {
    const out: Record<string, number> = {};
    for (const m of members) {
      const val = exactInputs[m.id] ?? '';
      out[m.id] = val.trim() === '' ? 0 : (parseRupeesToPaise(val) ?? -1);
    }
    return out;
  }, [exactInputs, members]);

  const preview = useMemo(() => {
    if (splitMethod === 'EXACT' && Object.values(exactSharesPaise).some((v) => v < 0)) {
      return { shares: {}, error: 'Enter valid non-negative rupee amounts (max 2 decimals)' };
    }
    return previewExpenseSplits({
      amountPaise: totalPaise,
      splitMethod,
      members,
      participantIds,
      exactShares: exactSharesPaise,
      rangeStart,
      rangeEnd
    });
  }, [totalPaise, splitMethod, members, participantIds, exactSharesPaise, rangeStart, rangeEnd]);

  const mutation = useMutation({
    mutationFn: (payload: ExpensePayload) =>
      editingExpense
        ? updateExpenseApi(tripId, editingExpense.id, payload)
        : createExpenseApi(tripId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', tripId] });
      toast(editingExpense ? 'Expense updated.' : 'Expense added.', 'success');
      onClose();
    },
    onError: (err) => {
      setFormError(getApiErrorMessage(err));
    }
  });

  const toggleParticipant = (memberId: string) => {
    setParticipantIds((prev) =>
      prev.includes(memberId) ? prev.filter((id) => id !== memberId) : [...prev, memberId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!title.trim()) {
      setFormError('Expense title is required');
      return;
    }

    const parsedAmount = parseRupeesToPaise(amountStr);
    if (!parsedAmount || parsedAmount <= 0) {
      setFormError('Enter a valid amount greater than 0 (up to 2 decimal places)');
      return;
    }

    let payers: Array<{ memberId: string; amountPaise: number }> = [];
    if (!multiPayerMode) {
      if (!singlePayerId) {
        setFormError('Select who paid');
        return;
      }
      payers = [{ memberId: singlePayerId, amountPaise: parsedAmount }];
    } else {
      let payerSum = 0;
      for (const m of members) {
        const raw = payerInputs[m.id] ?? '';
        if (!raw.trim()) continue;
        const pAmount = parseRupeesToPaise(raw);
        if (pAmount === null || pAmount < 0) {
          setFormError(`Invalid payer amount for ${m.user.name}`);
          return;
        }
        if (pAmount > 0) {
          payers.push({ memberId: m.id, amountPaise: pAmount });
          payerSum += pAmount;
        }
      }
      if (payers.length === 0 || payerSum !== parsedAmount) {
        setFormError(
          `Payer amounts (${formatPaise(payerSum, currency)}) must sum to ${formatPaise(parsedAmount, currency)}`
        );
        return;
      }
    }

    if (preview.error) {
      setFormError(preview.error);
      return;
    }

    const payload: ExpensePayload = {
      title: title.trim(),
      amountPaise: parsedAmount,
      category,
      date,
      stopId: stopId || null,
      splitMethod,
      payers
    };

    if (splitMethod === 'EQUAL') {
      payload.participantIds = participantIds;
    } else if (splitMethod === 'EXACT') {
      payload.exactShares = members.map((m) => ({
        memberId: m.id,
        sharePaise: exactSharesPaise[m.id] ?? 0
      }));
    } else {
      payload.rangeStart = rangeStart;
      payload.rangeEnd = rangeEnd;
      payload.participantIds = participantIds;
    }

    mutation.mutate(payload);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={editingExpense ? 'Edit Expense' : 'Add Expense'}
      subtitle="All amounts are stored in exact integer paise and previewed live before saving."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <ErrorBanner message={formError} />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Title"
            type="text"
            placeholder="e.g. Beach Resort Stay"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <Input
            label={`Amount (${currency})`}
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            required
          />

          <Select
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </option>
            ))}
          </Select>

          <Input
            label="Date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />

          <div className="sm:col-span-2">
            <Select
              label="Itinerary Stop (Optional)"
              value={stopId}
              onChange={(e) => setStopId(e.target.value)}
            >
              <option value="">No specific stop</option>
              {stops.map((s) => (
                <option key={s.id} value={s.id}>
                  #{s.orderIndex + 1} {s.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Payers */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Paid By
            </span>
            <button
              type="button"
              onClick={() => setMultiPayerMode((v) => !v)}
              className="text-xs font-semibold text-brand-700 hover:underline"
            >
              {multiPayerMode ? 'Switch to single payer' : 'Multiple payers?'}
            </button>
          </div>

          {!multiPayerMode ? (
            <Select
              value={singlePayerId}
              onChange={(e) => setSinglePayerId(e.target.value)}
              aria-label="Single payer"
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.user.name}
                </option>
              ))}
            </Select>
          ) : (
            <div className="space-y-2">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={m.user.name} size="sm" />
                    <span className="text-sm font-medium text-slate-800">{m.user.name}</span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right text-sm focus:border-brand-700 focus:outline-none"
                    placeholder="0.00"
                    value={payerInputs[m.id] ?? ''}
                    onChange={(e) =>
                      setPayerInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Split Method Switch */}
        <div className="rounded-xl border border-slate-200 p-3.5">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
            Split Method
          </span>
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
            {(['EQUAL', 'EXACT', 'TIME_BASED'] as SplitMethod[]).map((method) => (
              <button
                key={method}
                type="button"
                onClick={() => setSplitMethod(method)}
                className={`rounded-md px-2.5 py-2 text-xs font-semibold transition-colors ${
                  splitMethod === method
                    ? 'bg-brand-700 text-white shadow-soft'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {method === 'EQUAL'
                  ? 'Equal'
                  : method === 'EXACT'
                    ? 'Exact'
                    : 'Time-Based'}
              </button>
            ))}
          </div>

          {splitMethod === 'EQUAL' && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-slate-500">Select participants:</p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {members.map((m) => (
                  <label
                    key={m.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
                  >
                    <input
                      type="checkbox"
                      className="rounded text-brand-700"
                      checked={participantIds.includes(m.id)}
                      onChange={() => toggleParticipant(m.id)}
                    />
                    <Avatar name={m.user.name} size="sm" />
                    <span className="font-medium text-slate-800">{m.user.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {splitMethod === 'EXACT' && (
            <div className="mt-3 space-y-2">
              <p className="text-xs text-slate-500">
                Enter exact {currency} share for each member:
              </p>
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={m.user.name} size="sm" />
                    <span className="text-sm font-medium text-slate-800">{m.user.name}</span>
                  </div>
                  <input
                    type="text"
                    inputMode="decimal"
                    className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-right text-sm focus:border-brand-700 focus:outline-none"
                    placeholder="0.00"
                    value={exactInputs[m.id] ?? ''}
                    onChange={(e) =>
                      setExactInputs((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                  />
                </div>
              ))}
            </div>
          )}

          {splitMethod === 'TIME_BASED' && (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input
                  label="Stay Check-In"
                  type="date"
                  value={rangeStart}
                  onChange={(e) => setRangeStart(e.target.value)}
                />
                <Input
                  label="Stay Check-Out"
                  type="date"
                  value={rangeEnd}
                  onChange={(e) => setRangeEnd(e.target.value)}
                />
              </div>
              <p className="text-xs text-slate-500">
                Charged proportionally by nights present between join and leave dates.
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {members.map((m) => (
                  <label
                    key={m.id}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-slate-200 px-2.5 py-2 text-xs hover:bg-slate-50"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium text-slate-800">
                      <input
                        type="checkbox"
                        checked={participantIds.includes(m.id)}
                        onChange={() => toggleParticipant(m.id)}
                      />
                      {m.user.name}
                    </span>
                    <span className="text-slate-500">
                      {formatDateShort(m.joinDate)} → {formatDateShort(m.leaveDate)}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Live Share Preview */}
        <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-brand-800">
              Live Split Preview
            </span>
            {totalPaise > 0 && (
              <span className="text-xs font-semibold text-brand-900">
                Total: {formatPaise(totalPaise, currency)}
              </span>
            )}
          </div>
          {preview.error ? (
            <p className="text-xs font-medium text-rose-700">{preview.error}</p>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2">
                    <Avatar name={m.user.name} size="sm" />
                    <span className="font-medium text-slate-800">{m.user.name}</span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-900">
                    {formatPaise(preview.shares[m.id] ?? 0, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={mutation.isPending}>
            {editingExpense ? 'Save Changes' : 'Add Expense'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
