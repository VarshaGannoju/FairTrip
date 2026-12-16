import PDFDocument from 'pdfkit';
import { prisma } from '../config/prisma.js';
import { getTripSummary } from './trip.service.js';

function formatMoney(paise: number, currency: string): string {
  const sign = paise < 0 ? '-' : '';
  const absRupees = (Math.abs(paise) / 100).toFixed(2);
  return `${sign}${currency} ${absRupees}`;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function generateTripSummaryPdf(tripId: string): Promise<{
  filename: string;
  buffer: Buffer;
}> {
  const [summary, expenses] = await Promise.all([
    getTripSummary(tripId),
    prisma.expense.findMany({
      where: { tripId },
      include: {
        payers: {
          include: {
            member: { include: { user: { select: { name: true } } } }
          }
        },
        stop: { select: { name: true } }
      },
      orderBy: { date: 'asc' }
    })
  ]);

  const doc = new PDFDocument({ margin: 45, size: 'A4' });
  const chunks: Buffer[] = [];

  const bufferPromise = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const currency = summary.trip.currency;

  const ensureSpace = (needed = 40) => {
    if (doc.y + needed > doc.page.height - 50) {
      doc.addPage();
    }
  };

  // Header
  doc.fontSize(20).font('Helvetica-Bold').text(`TripSplit Summary: ${summary.trip.name}`);
  doc.moveDown(0.3);
  doc
    .fontSize(10)
    .font('Helvetica')
    .fillColor('#444444')
    .text(
      `Dates: ${formatDate(summary.trip.startDate)} to ${formatDate(summary.trip.endDate)}   |   Currency: ${currency}   |   Invite Code: ${summary.trip.inviteCode}`
    );
  doc.text(
    `Total Spend: ${formatMoney(summary.totalSpendPaise, currency)}   |   Expenses: ${summary.expenseCount}`
  );
  doc.fillColor('#000000');
  doc.moveDown(1);

  // Members Section
  ensureSpace(80);
  doc.fontSize(13).font('Helvetica-Bold').text('Members & Participation');
  doc.moveDown(0.3);
  doc.fontSize(9).font('Helvetica-Bold');
  doc.text('Name', 45, doc.y, { continued: true, width: 150 });
  doc.text('Role', 200, doc.y, { continued: true, width: 70 });
  doc.text('Join Date', 275, doc.y, { continued: true, width: 95 });
  doc.text('Leave Date', 375, doc.y);
  doc.moveTo(45, doc.y + 2).lineTo(550, doc.y + 2).strokeColor('#CCCCCC').stroke();
  doc.moveDown(0.3);

  doc.font('Helvetica').fillColor('#111111');
  for (const m of summary.memberSpend) {
    ensureSpace(20);
    const y = doc.y;
    doc.text(m.name, 45, y, { width: 150 });
    doc.text(m.role, 200, y, { width: 70 });
    doc.text(formatDate(m.joinDate), 275, y, { width: 95 });
    doc.text(formatDate(m.leaveDate), 375, y, { width: 100 });
    doc.y = y + 15;
  }
  doc.moveDown(1);

  // Balances Section
  ensureSpace(80);
  doc.fontSize(13).font('Helvetica-Bold').text('Member Balances');
  doc.moveDown(0.3);
  doc.fontSize(9).font('Helvetica-Bold');
  doc.text('Member', 45, doc.y, { continued: true, width: 140 });
  doc.text('Paid', 190, doc.y, { continued: true, width: 90 });
  doc.text('Owed', 285, doc.y, { continued: true, width: 90 });
  doc.text('Net', 380, doc.y, { continued: true, width: 85 });
  doc.text('Outstanding', 465, doc.y);
  doc.moveTo(45, doc.y + 2).lineTo(550, doc.y + 2).strokeColor('#CCCCCC').stroke();
  doc.moveDown(0.3);

  doc.font('Helvetica');
  for (const m of summary.memberSpend) {
    ensureSpace(20);
    const y = doc.y;
    doc.text(m.name, 45, y, { width: 140 });
    doc.text(formatMoney(m.paidPaise, currency), 190, y, { width: 90 });
    doc.text(formatMoney(m.owedPaise, currency), 285, y, { width: 90 });
    doc.text(formatMoney(m.netPaise, currency), 380, y, { width: 85 });
    doc.text(formatMoney(m.outstandingPaise, currency), 465, y, { width: 85 });
    doc.y = y + 15;
  }
  doc.moveDown(1);

  // Settlement Plan Section
  ensureSpace(80);
  doc.fontSize(13).font('Helvetica-Bold').text('Optimized Settlement Plan');
  doc.moveDown(0.3);
  doc.fontSize(9).font('Helvetica');

  if (summary.settlementPlan.pendingTransfers.length === 0) {
    doc.text('All balances are settled! No pending transfers.');
  } else {
    for (const t of summary.settlementPlan.pendingTransfers) {
      ensureSpace(18);
      const upiNote = t.toUpiId ? ` (UPI: ${t.toUpiId})` : '';
      doc.text(`• ${t.fromName} pays ${t.toName}: ${formatMoney(t.amountPaise, currency)}${upiNote}`);
    }
  }

  if (summary.settlementPlan.paidSettlements.length > 0) {
    doc.moveDown(0.5);
    doc.font('Helvetica-Bold').text('Recorded Paid Settlements:');
    doc.font('Helvetica');
    for (const s of summary.settlementPlan.paidSettlements) {
      ensureSpace(18);
      const paidDate = s.paidAt ? formatDate(s.paidAt) : '-';
      doc.text(`• ${s.fromName} paid ${s.toName}: ${formatMoney(s.amountPaise, currency)} (${paidDate})`);
    }
  }
  doc.moveDown(1);

  // Expenses Table
  ensureSpace(80);
  doc.fontSize(13).font('Helvetica-Bold').text('Expenses');
  doc.moveDown(0.3);
  doc.fontSize(9).font('Helvetica-Bold');
  doc.text('Date', 45, doc.y, { continued: true, width: 65 });
  doc.text('Title', 115, doc.y, { continued: true, width: 155 });
  doc.text('Category', 275, doc.y, { continued: true, width: 65 });
  doc.text('Split', 345, doc.y, { continued: true, width: 65 });
  doc.text('Paid By', 415, doc.y, { continued: true, width: 70 });
  doc.text('Amount', 485, doc.y);
  doc.moveTo(45, doc.y + 2).lineTo(550, doc.y + 2).strokeColor('#CCCCCC').stroke();
  doc.moveDown(0.3);

  doc.font('Helvetica');
  for (const exp of expenses) {
    ensureSpace(24);
    const y = doc.y;
    const paidBy = exp.payers.map((p) => p.member.user.name).join(', ');
    doc.text(formatDate(exp.date), 45, y, { width: 65 });
    doc.text(exp.title, 115, y, { width: 155 });
    doc.text(exp.category, 275, y, { width: 65 });
    doc.text(exp.splitMethod, 345, y, { width: 65 });
    doc.text(paidBy, 415, y, { width: 70 });
    doc.text(formatMoney(exp.amountPaise, currency), 485, y, { width: 70 });
    doc.y = Math.max(doc.y, y + 16);
  }

  doc.end();
  const buffer = await bufferPromise;
  const safeName = summary.trip.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return {
    filename: `tripsplit-${safeName || 'summary'}.pdf`,
    buffer
  };
}
