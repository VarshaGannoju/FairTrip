import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  QrCode,
  RotateCcw
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { getApiErrorMessage } from '../api/client';
import { markSettlementPaidApi, undoSettlementPaidApi } from '../api/settlements';
import type { SettlementPlan, TripMember } from '../types';
import { formatDateShort } from '../utils/dates';
import { formatPaise, formatSignedPaise } from '../utils/money';
import { EmptyState } from './EmptyState';
import { ErrorBanner } from './ErrorBanner';
import { Avatar, Badge, Button, Card, useToast } from './ui';

export function TripSettleUpTab({
  tripId,
  plan,
  currentMembership
}: {
  tripId: string;
  plan: SettlementPlan;
  currentMembership: TripMember;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [openQrKey, setOpenQrKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOwner = currentMembership.role === 'OWNER';

  const markPaidMutation = useMutation({
    mutationFn: (payload: { fromMemberId: string; toMemberId: string; amountPaise: number }) =>
      markSettlementPaidApi(tripId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', tripId] });
      setError(null);
      toast('Settlement marked as paid.', 'success');
    },
    onError: (err) => setError(getApiErrorMessage(err))
  });

  const undoPaidMutation = useMutation({
    mutationFn: (settlementId: string) => undoSettlementPaidApi(tripId, settlementId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['trip', tripId] });
      setError(null);
      toast('Settlement reverted to pending.', 'info');
    },
    onError: (err) => setError(getApiErrorMessage(err))
  });

  return (
    <div className="space-y-6">
      <ErrorBanner message={error} />

      {/* Balances Table */}
      <div>
        <h3 className="text-base font-semibold text-slate-900">Member Balances</h3>
        <p className="text-sm text-slate-500">
          Net balances derived from expenses, minus any marked-paid settlements.
        </p>

        <Card padding="none" className="mt-3 overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3 text-right">Expense Net</th>
                <th className="px-4 py-3 text-right">Remaining Outstanding</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {plan.memberBalances.map((b) => (
                <tr key={b.memberId}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={b.name} size="sm" />
                      <div>
                        <div className="font-medium text-slate-900">{b.name}</div>
                        <div className="text-xs text-slate-500">
                          {b.upiId || 'No UPI ID saved'}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                    {formatSignedPaise(b.rawNetPaise, plan.currency)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Badge
                      variant={
                        b.outstandingPaise > 0
                          ? 'green'
                          : b.outstandingPaise < 0
                            ? 'red'
                            : 'neutral'
                      }
                      className="font-mono font-semibold"
                    >
                      {formatSignedPaise(b.outstandingPaise, plan.currency)}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      {/* Pending Settlements */}
      <div className="space-y-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Optimized Settlement Plan ({plan.pendingTransfers.length} pending)
          </h3>
          <p className="text-sm text-slate-500">
            At most n - 1 transfers. Only the recipient or trip owner can mark a payment as paid.
          </p>
        </div>

        {plan.pendingTransfers.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
            title="Fully settled"
            description="Every member's outstanding balance is zero."
          />
        ) : (
          <div className="space-y-3">
            {plan.pendingTransfers.map((t) => {
              const key = `${t.fromMemberId}-${t.toMemberId}-${t.amountPaise}`;
              const qrOpen = openQrKey === key;
              const canConfirm = isOwner || t.toUserId === currentMembership.userId;

              return (
                <Card key={key} className="space-y-3">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Avatar name={t.fromName} size="sm" />
                        <span className="text-sm font-semibold text-slate-900">
                          {t.fromName} pays {t.toName}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                        <Avatar name={t.toName} size="sm" />
                        <Badge variant="amber">Pending</Badge>
                      </div>
                      <p className="font-mono text-lg font-bold text-slate-900">
                        {formatPaise(t.amountPaise, plan.currency)}
                      </p>
                      {t.toUpiId ? (
                        <p className="text-xs text-slate-500">
                          Recipient UPI: <span className="font-mono">{t.toUpiId}</span>
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500">
                          UPI unavailable — ask {t.toName} to save a UPI ID in their Profile.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {t.upiLink && (
                        <>
                          <a href={t.upiLink}>
                            <Button variant="secondary" size="sm">
                              <ExternalLink className="h-3.5 w-3.5" />
                              <span>Pay via UPI</span>
                            </Button>
                          </a>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setOpenQrKey(qrOpen ? null : key)}
                          >
                            <QrCode className="h-3.5 w-3.5" />
                            <span>{qrOpen ? 'Hide QR' : 'Show QR'}</span>
                          </Button>
                        </>
                      )}

                      {canConfirm ? (
                        <Button
                          size="sm"
                          loading={markPaidMutation.isPending}
                          onClick={() =>
                            markPaidMutation.mutate({
                              fromMemberId: t.fromMemberId,
                              toMemberId: t.toMemberId,
                              amountPaise: t.amountPaise
                            })
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mark as paid</span>
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-500">
                          Only {t.toName} or owner can confirm
                        </span>
                      )}
                    </div>
                  </div>

                  {qrOpen && t.upiLink && (
                    <div className="flex flex-col items-start gap-3 border-t border-slate-100 pt-3 sm:flex-row sm:items-center">
                      <div className="rounded-xl border border-slate-200 bg-white p-2.5">
                        <QRCodeSVG value={t.upiLink} size={136} />
                      </div>
                      <div className="text-xs text-slate-600">
                        <p className="font-semibold text-slate-900">Scan with any UPI app</p>
                        <p className="mt-1 break-all font-mono text-[11px] text-slate-500">
                          {t.upiLink}
                        </p>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Paid Settlements */}
      {plan.paidSettlements.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-base font-semibold text-slate-900">Paid Settlements</h3>
          <div className="space-y-2.5">
            {plan.paidSettlements.map((s) => {
              const canUndo = isOwner || s.toUserId === currentMembership.userId;
              return (
                <Card
                  key={s.id}
                  padding="sm"
                  className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
                >
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Avatar name={s.fromName} size="sm" />
                    <span className="text-sm font-semibold text-slate-900">
                      {s.fromName} pays {s.toName}
                    </span>
                    <span className="font-mono text-sm font-bold text-emerald-700">
                      {formatPaise(s.amountPaise, plan.currency)}
                    </span>
                    <Badge variant="green">Paid</Badge>
                    <span className="text-xs text-slate-500">
                      on {formatDateShort(s.paidAt)}
                    </span>
                  </div>

                  {canUndo && (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={undoPaidMutation.isPending}
                      onClick={() => undoPaidMutation.mutate(s.id)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Undo</span>
                    </Button>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
