import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Car,
  ChevronDown,
  ChevronUp,
  Compass,
  Edit3,
  Hotel,
  Plus,
  Receipt,
  ShoppingBag,
  Tag,
  Trash2,
  Utensils
} from 'lucide-react';
import { getApiErrorMessage } from '../api/client';
import { deleteExpenseApi } from '../api/expenses';
import type { Expense, ExpenseCategory, Stop, TripMember } from '../types';
import { formatDateShort } from '../utils/dates';
import { formatPaise } from '../utils/money';
import { AddExpenseModal } from './AddExpenseModal';
import { EmptyState } from './EmptyState';
import { ErrorBanner } from './ErrorBanner';
import { Avatar, Badge, Button, Card, ConfirmDialog, useToast } from './ui';

function CategoryIcon({ category }: { category: ExpenseCategory }) {
  const cls = 'h-4 w-4';
  switch (category) {
    case 'hotel':
      return <Hotel className={cls} />;
    case 'food':
      return <Utensils className={cls} />;
    case 'transport':
      return <Car className={cls} />;
    case 'activities':
      return <Compass className={cls} />;
    case 'shopping':
      return <ShoppingBag className={cls} />;
    default:
      return <Tag className={cls} />;
  }
}

export function TripExpensesTab({
  tripId,
  currency,
  tripStartDate,
  tripEndDate,
  members,
  stops,
  expenses
}: {
  tripId: string;
  currency: string;
  tripStartDate: string;
  tripEndDate: string;
  members: TripMember[];
  stops: Stop[];
  expenses: Expense[];
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Expense | null>(null);
  const [error, setError] = useState<string | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (expenseId: string) => deleteExpenseApi(tripId, expenseId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', tripId] });
      setDeleteTarget(null);
      setError(null);
      toast('Expense deleted.', 'info');
    },
    onError: (err) => {
      setDeleteTarget(null);
      setError(getApiErrorMessage(err));
    }
  });

  const groupedByDate = useMemo(() => {
    const groups: Array<{ dateKey: string; items: Expense[]; dayTotalPaise: number }> = [];
    const map = new Map<string, Expense[]>();

    for (const exp of expenses) {
      const key = exp.date.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(exp);
      map.set(key, list);
    }

    for (const [dateKey, items] of map.entries()) {
      groups.push({
        dateKey,
        items,
        dayTotalPaise: items.reduce((sum, e) => sum + e.amountPaise, 0)
      });
    }
    return groups;
  }, [expenses]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Expenses</h3>
          <p className="text-sm text-slate-500">
            Grouped by date. Expand any row to inspect who paid and each person&apos;s share.
          </p>
        </div>
        <Button
          onClick={() => {
            setEditingExpense(null);
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          <span>Add Expense</span>
        </Button>
      </div>

      <ErrorBanner message={error} />

      {expenses.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-5 w-5" />}
          title="No expenses recorded yet"
          description="Add your first expense to calculate balances and generate an optimized settlement plan."
          action={
            <Button
              onClick={() => {
                setEditingExpense(null);
                setModalOpen(true);
              }}
            >
              Add First Expense
            </Button>
          }
        />
      ) : (
        <div className="space-y-5">
          {groupedByDate.map((group) => (
            <div key={group.dateKey} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  {formatDateShort(group.dateKey)}
                </h4>
                <span className="text-xs font-semibold text-slate-700">
                  {formatPaise(group.dayTotalPaise, currency)}
                </span>
              </div>

              <Card padding="none" className="divide-y divide-slate-100 overflow-hidden">
                {group.items.map((exp) => {
                  const isExpanded = expandedId === exp.id;
                  return (
                    <div key={exp.id}>
                      <div className="flex flex-col justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                            <CategoryIcon category={exp.category} />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-slate-900">{exp.title}</p>
                              <Badge variant="neutral">{exp.splitMethod}</Badge>
                            </div>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Paid by{' '}
                              {exp.payers
                                .map(
                                  (p) =>
                                    `${p.member.user.name} (${formatPaise(p.amountPaise, currency)})`
                                )
                                .join(', ')}
                            </p>
                            {(exp.stop || (exp.splitMethod === 'TIME_BASED' && exp.rangeStart && exp.rangeEnd)) && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {exp.stop ? `Stop: ${exp.stop.name}` : ''}
                                {exp.stop && exp.rangeStart ? ' · ' : ''}
                                {exp.splitMethod === 'TIME_BASED' && exp.rangeStart && exp.rangeEnd
                                  ? `Stay: ${formatDateShort(exp.rangeStart)} → ${formatDateShort(exp.rangeEnd)}`
                                  : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                          <span className="text-base font-bold text-slate-900">
                            {formatPaise(exp.amountPaise, currency)}
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setExpandedId(isExpanded ? null : exp.id)}
                            >
                              {isExpanded ? (
                                <>
                                  <span>Hide</span>
                                  <ChevronUp className="h-3.5 w-3.5" />
                                </>
                              ) : (
                                <>
                                  <span>Details</span>
                                  <ChevronDown className="h-3.5 w-3.5" />
                                </>
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Edit ${exp.title}`}
                              onClick={() => {
                                setEditingExpense(exp);
                                setModalOpen(true);
                              }}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label={`Delete ${exp.title}`}
                              onClick={() => setDeleteTarget(exp)}
                              className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                Who Paid
                              </p>
                              <ul className="mt-1.5 space-y-1.5 text-xs">
                                {exp.payers.map((p) => (
                                  <li
                                    key={p.id}
                                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                                  >
                                    <span className="flex items-center gap-2 font-medium text-slate-800">
                                      <Avatar name={p.member.user.name} size="sm" />
                                      {p.member.user.name}
                                    </span>
                                    <span className="font-mono font-semibold text-slate-900">
                                      {formatPaise(p.amountPaise, currency)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>

                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                                Per-Person Share ({exp.splitMethod})
                              </p>
                              <ul className="mt-1.5 space-y-1.5 text-xs">
                                {exp.splits.map((s) => (
                                  <li
                                    key={s.id}
                                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                                  >
                                    <span className="flex items-center gap-2 font-medium text-slate-800">
                                      <Avatar name={s.member.user.name} size="sm" />
                                      {s.member.user.name}
                                    </span>
                                    <span className="font-mono font-semibold text-slate-900">
                                      {formatPaise(s.sharePaise, currency)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </Card>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <AddExpenseModal
          tripId={tripId}
          currency={currency}
          tripStartDate={tripStartDate}
          tripEndDate={tripEndDate}
          members={members}
          stops={stops}
          editingExpense={editingExpense}
          onClose={() => {
            setModalOpen(false);
            setEditingExpense(null);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Expense?"
        message={`Delete "${deleteTarget?.title}" (${deleteTarget ? formatPaise(deleteTarget.amountPaise, currency) : ''})? Member balances will recalculate automatically.`}
        confirmLabel="Delete Expense"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
