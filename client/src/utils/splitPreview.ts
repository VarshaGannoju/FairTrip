import type { SplitMethod, TripMember } from '../types';

const MS_PER_DAY = 86_400_000;

function toUtcDayIndex(input: string): number {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return 0;
  return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / MS_PER_DAY);
}

export function previewExpenseSplits(params: {
  amountPaise: number;
  splitMethod: SplitMethod;
  members: TripMember[];
  participantIds: string[];
  exactShares: Record<string, number>;
  rangeStart: string;
  rangeEnd: string;
}): { shares: Record<string, number>; error: string | null } {
  const { amountPaise, splitMethod, members, participantIds, exactShares, rangeStart, rangeEnd } =
    params;

  if (!Number.isSafeInteger(amountPaise) || amountPaise <= 0) {
    return { shares: {}, error: 'Enter a valid amount greater than 0' };
  }

  if (splitMethod === 'EQUAL') {
    if (participantIds.length === 0) {
      return { shares: {}, error: 'Select at least one participant' };
    }
    const sorted = [...participantIds].sort((a, b) => a.localeCompare(b));
    const base = Math.floor(amountPaise / sorted.length);
    const rem = amountPaise % sorted.length;
    const shares: Record<string, number> = {};
    sorted.forEach((id, idx) => {
      shares[id] = base + (idx < rem ? 1 : 0);
    });
    return { shares, error: null };
  }

  if (splitMethod === 'EXACT') {
    const shares: Record<string, number> = {};
    let sum = 0;
    for (const m of members) {
      const val = exactShares[m.id] ?? 0;
      shares[m.id] = val;
      sum += val;
    }
    if (sum !== amountPaise) {
      return {
        shares,
        error: `Exact shares sum (${(sum / 100).toFixed(2)}) must equal total (${(amountPaise / 100).toFixed(2)})`
      };
    }
    return { shares, error: null };
  }

  // TIME_BASED
  if (!rangeStart || !rangeEnd) {
    return { shares: {}, error: 'Select both check-in and check-out dates' };
  }
  const startDay = toUtcDayIndex(rangeStart);
  const endDay = toUtcDayIndex(rangeEnd);
  if (endDay < startDay) {
    return { shares: {}, error: 'End date must be on or after start date' };
  }

  const targetMembers =
    participantIds.length > 0 ? members.filter((m) => participantIds.includes(m.id)) : members;

  const weighted = targetMembers.map((m) => {
    const joinDay = toUtcDayIndex(m.joinDate);
    const leaveDay = toUtcDayIndex(m.leaveDate);
    let units = 0;
    if (startDay === endDay) {
      units = joinDay <= startDay && leaveDay >= startDay ? 1 : 0;
    } else {
      const overlapStart = Math.max(startDay, joinDay);
      const overlapEnd = Math.min(endDay, leaveDay);
      units = Math.max(0, overlapEnd - overlapStart);
    }
    return { memberId: m.id, units, fractionalRemainder: 0 };
  });

  const totalUnits = weighted.reduce((acc, w) => acc + w.units, 0);
  if (totalUnits === 0) {
    return { shares: {}, error: 'No selected members overlap this date range' };
  }

  const shares: Record<string, number> = {};
  let assigned = 0;
  for (const item of weighted) {
    if (item.units === 0) {
      shares[item.memberId] = 0;
      continue;
    }
    const numerator = BigInt(amountPaise) * BigInt(item.units);
    const denom = BigInt(totalUnits);
    const base = Number(numerator / denom);
    item.fractionalRemainder = Number(numerator % denom);
    shares[item.memberId] = base;
    assigned += base;
  }

  const leftover = amountPaise - assigned;
  if (leftover > 0) {
    const active = weighted
      .filter((w) => w.units > 0)
      .sort((a, b) => {
        if (b.fractionalRemainder !== a.fractionalRemainder) {
          return b.fractionalRemainder - a.fractionalRemainder;
        }
        return a.memberId.localeCompare(b.memberId);
      });
    for (let i = 0; i < leftover; i++) {
      const target = active[i];
      if (target) {
        shares[target.memberId] = (shares[target.memberId] ?? 0) + 1;
      }
    }
  }

  return { shares, error: null };
}
