import { useState } from 'react';
import { FileDown } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { getApiErrorMessage } from '../api/client';
import { downloadTripSummaryPdfApi } from '../api/trips';
import type { TripSummary } from '../types';
import { formatDateShort } from '../utils/dates';
import { formatPaise, formatSignedPaise } from '../utils/money';
import { ErrorBanner } from './ErrorBanner';
import { Avatar, Badge, Button, Card, useToast } from './ui';

const CHART_COLORS = ['#0F766E', '#F06449', '#0D9488', '#334155', '#F59E0B', '#64748B'];

export function TripSummaryTab({ summary }: { summary: TripSummary }) {
  const currency = summary.trip.currency;
  const { toast } = useToast();
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const handleExportPdf = async () => {
    setPdfError(null);
    setDownloadingPdf(true);
    try {
      await downloadTripSummaryPdfApi(summary.trip.id, summary.trip.name);
      toast('PDF summary downloaded.', 'success');
    } catch (err) {
      setPdfError(getApiErrorMessage(err, 'Failed to download PDF summary'));
    } finally {
      setDownloadingPdf(false);
    }
  };

  const categoryData = summary.categorySpend.map((c) => ({
    name: c.category.charAt(0).toUpperCase() + c.category.slice(1),
    rupees: Number((c.amountPaise / 100).toFixed(2)),
    amountPaise: c.amountPaise
  }));

  const dayData = summary.daySpend.map((d) => ({
    date: formatDateShort(d.date),
    rupees: Number((d.amountPaise / 100).toFixed(2)),
    amountPaise: d.amountPaise
  }));

  return (
    <div className="space-y-6">
      <ErrorBanner message={pdfError} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Trip Financial Summary</h3>
          <p className="text-sm text-slate-500">
            Category breakdown, daily spend, member totals, and PDF export.
          </p>
        </div>
        <Button onClick={handleExportPdf} loading={downloadingPdf}>
          <FileDown className="h-4 w-4" />
          <span>{downloadingPdf ? 'Exporting PDF...' : 'Export PDF'}</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Total Trip Spend
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {formatPaise(summary.totalSpendPaise, currency)}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Recorded Expenses
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{summary.expenseCount}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Pending Transfers
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {summary.settlementPlan.pendingTransfers.length}
          </p>
        </Card>
      </div>

      {/* Member Spend Table */}
      <Card padding="none" className="overflow-x-auto">
        <div className="border-b border-slate-100 px-4 py-3">
          <h4 className="text-sm font-semibold text-slate-900">Spend Per Member (Paid vs Owed)</h4>
        </div>
        <table className="min-w-full divide-y divide-slate-100 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Member</th>
              <th className="px-4 py-3 text-right">Paid</th>
              <th className="px-4 py-3 text-right">Fair Share</th>
              <th className="px-4 py-3 text-right">Net Balance</th>
              <th className="px-4 py-3 text-right">Outstanding</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {summary.memberSpend.map((m) => (
              <tr key={m.memberId}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Avatar name={m.name} size="sm" />
                    <span className="font-medium text-slate-900">{m.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                  {formatPaise(m.paidPaise, currency)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                  {formatPaise(m.owedPaise, currency)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-slate-700">
                  {formatSignedPaise(m.netPaise, currency)}
                </td>
                <td className="px-4 py-3 text-right">
                  <Badge
                    variant={
                      m.outstandingPaise > 0
                        ? 'green'
                        : m.outstandingPaise < 0
                          ? 'red'
                          : 'neutral'
                    }
                    className="font-mono font-semibold"
                  >
                    {formatSignedPaise(m.outstandingPaise, currency)}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <h4 className="mb-3 text-sm font-semibold text-slate-900">Category-wise Spending</h4>
          {categoryData.length === 0 ? (
            <p className="text-sm text-slate-500">No expense data yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="rupees"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={82}
                    paddingAngle={2}
                    label={({ name, value }) => `${name} (${value})`}
                  >
                    {categoryData.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: number) =>
                      `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card>
          <h4 className="mb-3 text-sm font-semibold text-slate-900">Day-wise Spending</h4>
          {dayData.length === 0 ? (
            <p className="text-sm text-slate-500">No expense data yet.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dayData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: number) =>
                      `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                    }
                  />
                  <Bar dataKey="rupees" fill="#0F766E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {summary.stopSpend.length > 0 && (
        <Card padding="none" className="overflow-x-auto">
          <div className="border-b border-slate-100 px-4 py-3">
            <h4 className="text-sm font-semibold text-slate-900">Spending by Stop</h4>
          </div>
          <table className="min-w-full divide-y divide-slate-100 text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Stop</th>
                <th className="px-4 py-3 text-right">Total Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {summary.stopSpend.map((s) => (
                <tr key={s.stopId}>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.stopName}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900">
                    {formatPaise(s.amountPaise, currency)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
