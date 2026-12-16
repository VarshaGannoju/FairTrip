export interface ExactShareInput {
  memberId: string;
  sharePaise: number;
}

export interface TimeBasedMemberInput {
  memberId: string;
  joinDate: Date | string;
  leaveDate: Date | string;
}

export interface ExpenseBalanceInput {
  amountPaise?: number;
  payers: Array<{ memberId: string; amountPaise: number }>;
  splits: Array<{ memberId: string; sharePaise: number }>;
}

export interface PaidSettlementInput {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
}

export interface Transfer {
  fromMemberId: string;
  toMemberId: string;
  amountPaise: number;
}

export class SplitEngineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SplitEngineError';
  }
}

const MS_PER_DAY = 86_400_000;

function assertNonNegativeInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new SplitEngineError(`${label} must be a non-negative integer in paise`);
  }
}

function assertPositiveInteger(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new SplitEngineError(`${label} must be a positive integer in paise`);
  }
}

function toUtcDayIndex(input: Date | string, label: string): number {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) {
    throw new SplitEngineError(`${label} is not a valid date`);
  }
  const utcMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.floor(utcMidnight / MS_PER_DAY);
}

/**
 * Splits totalPaise equally among participantIds.
 * Any remainder paise are distributed +1 at a time in sorted memberId order.
 */
export function splitEqual(
  totalPaise: number,
  participantIds: string[]
): Record<string, number> {
  assertPositiveInteger(totalPaise, 'totalPaise');

  if (participantIds.length === 0) {
    throw new SplitEngineError('At least one participant is required for equal split');
  }

  const uniqueIds = new Set(participantIds);
  if (uniqueIds.size !== participantIds.length) {
    throw new SplitEngineError('Duplicate participantIds are not allowed');
  }

  const sortedIds = [...participantIds].sort((a, b) => a.localeCompare(b));
  const count = sortedIds.length;
  const baseShare = Math.floor(totalPaise / count);
  const remainder = totalPaise % count;

  const result: Record<string, number> = {};
  for (let i = 0; i < sortedIds.length; i++) {
    const id = sortedIds[i]!;
    result[id] = baseShare + (i < remainder ? 1 : 0);
  }

  return result;
}

/**
 * Validates exact share amounts in paise and returns a normalized map.
 */
export function splitExact(
  totalPaise: number,
  exactShares: ExactShareInput[]
): Record<string, number> {
  assertPositiveInteger(totalPaise, 'totalPaise');

  if (exactShares.length === 0) {
    throw new SplitEngineError('At least one participant is required for exact split');
  }

  const result: Record<string, number> = {};
  let sum = 0;

  for (const entry of exactShares) {
    if (Object.prototype.hasOwnProperty.call(result, entry.memberId)) {
      throw new SplitEngineError(`Duplicate memberId in exact split: ${entry.memberId}`);
    }
    assertNonNegativeInteger(entry.sharePaise, `sharePaise for ${entry.memberId}`);
    result[entry.memberId] = entry.sharePaise;
    sum += entry.sharePaise;
  }

  if (sum !== totalPaise) {
    throw new SplitEngineError(
      `Exact split shares sum (${sum} paise) does not equal total (${totalPaise} paise)`
    );
  }

  return result;
}

/**
 * Splits totalPaise proportionally by person-nights/days overlap within [rangeStart, rangeEnd].
 * Members with zero overlap receive 0 paise.
 * Remainder paise are distributed deterministically via largest remainder, breaking ties by sorted memberId.
 */
export function splitTimeBased(
  totalPaise: number,
  rangeStart: Date | string,
  rangeEnd: Date | string,
  members: TimeBasedMemberInput[]
): Record<string, number> {
  assertPositiveInteger(totalPaise, 'totalPaise');

  if (members.length === 0) {
    throw new SplitEngineError('At least one member is required for time-based split');
  }

  const startDay = toUtcDayIndex(rangeStart, 'rangeStart');
  const endDay = toUtcDayIndex(rangeEnd, 'rangeEnd');

  if (endDay < startDay) {
    throw new SplitEngineError('rangeEnd must be on or after rangeStart');
  }

  const seen = new Set<string>();
  const weighted: Array<{
    memberId: string;
    units: number;
    baseShare: number;
    fractionalRemainder: number;
  }> = [];

  for (const m of members) {
    if (seen.has(m.memberId)) {
      throw new SplitEngineError(`Duplicate memberId in time-based split: ${m.memberId}`);
    }
    seen.add(m.memberId);

    const joinDay = toUtcDayIndex(m.joinDate, `joinDate for ${m.memberId}`);
    const leaveDay = toUtcDayIndex(m.leaveDate, `leaveDate for ${m.memberId}`);

    if (leaveDay < joinDay) {
      throw new SplitEngineError(`leaveDate cannot be before joinDate for ${m.memberId}`);
    }

    let units = 0;
    if (startDay === endDay) {
      units = joinDay <= startDay && leaveDay >= startDay ? 1 : 0;
    } else {
      const overlapStart = Math.max(startDay, joinDay);
      const overlapEnd = Math.min(endDay, leaveDay);
      units = Math.max(0, overlapEnd - overlapStart);
    }

    weighted.push({
      memberId: m.memberId,
      units,
      baseShare: 0,
      fractionalRemainder: 0
    });
  }

  const totalUnits = weighted.reduce((acc, item) => acc + item.units, 0);
  if (totalUnits === 0) {
    throw new SplitEngineError('No members overlap the specified date range');
  }

  const result: Record<string, number> = {};
  let assignedTotal = 0;

  for (const item of weighted) {
    if (item.units === 0) {
      result[item.memberId] = 0;
      continue;
    }

    const numerator = BigInt(totalPaise) * BigInt(item.units);
    const totalUnitsBig = BigInt(totalUnits);
    const base = Number(numerator / totalUnitsBig);
    const rem = Number(numerator % totalUnitsBig);

    item.baseShare = base;
    item.fractionalRemainder = rem;
    result[item.memberId] = base;
    assignedTotal += base;
  }

  const leftoverPaise = totalPaise - assignedTotal;
  if (leftoverPaise > 0) {
    const activeSorted = weighted
      .filter((item) => item.units > 0)
      .sort((a, b) => {
        if (b.fractionalRemainder !== a.fractionalRemainder) {
          return b.fractionalRemainder - a.fractionalRemainder;
        }
        return a.memberId.localeCompare(b.memberId);
      });

    for (let i = 0; i < leftoverPaise; i++) {
      const target = activeSorted[i];
      if (target) {
        result[target.memberId] = (result[target.memberId] ?? 0) + 1;
      }
    }
  }

  return result;
}

/**
 * Computes net balance per member in integer paise (total paid minus total owed).
 * Positive balance means the member should receive money; negative means they owe money.
 * Optionally incorporates already-paid settlements to produce remaining outstanding balances.
 */
export function computeBalances(
  memberIds: string[],
  expenses: ExpenseBalanceInput[],
  paidSettlements: PaidSettlementInput[] = []
): Record<string, number> {
  const balances: Record<string, number> = {};
  for (const id of memberIds) {
    balances[id] = 0;
  }

  for (const expense of expenses) {
    let paidSum = 0;
    for (const payer of expense.payers) {
      assertNonNegativeInteger(payer.amountPaise, `payer amountPaise for ${payer.memberId}`);
      balances[payer.memberId] = (balances[payer.memberId] ?? 0) + payer.amountPaise;
      paidSum += payer.amountPaise;
    }

    let splitSum = 0;
    for (const split of expense.splits) {
      assertNonNegativeInteger(split.sharePaise, `split sharePaise for ${split.memberId}`);
      balances[split.memberId] = (balances[split.memberId] ?? 0) - split.sharePaise;
      splitSum += split.sharePaise;
    }

    if (expense.amountPaise !== undefined && paidSum !== expense.amountPaise) {
      throw new SplitEngineError(
        `Expense payers sum (${paidSum}) does not match expense amount (${expense.amountPaise})`
      );
    }

    if (paidSum !== splitSum) {
      throw new SplitEngineError(
        `Expense payers sum (${paidSum}) does not match splits sum (${splitSum})`
      );
    }
  }

  for (const settlement of paidSettlements) {
    assertPositiveInteger(settlement.amountPaise, 'settlement amountPaise');
    balances[settlement.fromMemberId] =
      (balances[settlement.fromMemberId] ?? 0) + settlement.amountPaise;
    balances[settlement.toMemberId] =
      (balances[settlement.toMemberId] ?? 0) - settlement.amountPaise;
  }

  return balances;
}

/**
 * Greedy settlement minimization algorithm:
 * Repeatedly matches the largest creditor with the largest debtor,
 * producing at most n - 1 transfers where all balances settle to zero.
 */
export function minimizeTransfers(balances: Record<string, number>): Transfer[] {
  const creditors: Array<{ memberId: string; amount: number }> = [];
  const debtors: Array<{ memberId: string; amount: number }> = [];

  let totalNet = 0;
  for (const [memberId, balance] of Object.entries(balances)) {
    if (!Number.isSafeInteger(balance)) {
      throw new SplitEngineError(`Balance for ${memberId} must be an integer in paise`);
    }
    totalNet += balance;
    if (balance > 0) {
      creditors.push({ memberId, amount: balance });
    } else if (balance < 0) {
      debtors.push({ memberId, amount: -balance });
    }
  }

  if (totalNet !== 0) {
    throw new SplitEngineError(`Balances must sum to zero (got ${totalNet} paise)`);
  }

  const sortDesc = (a: { memberId: string; amount: number }, b: { memberId: string; amount: number }) => {
    if (b.amount !== a.amount) {
      return b.amount - a.amount;
    }
    return a.memberId.localeCompare(b.memberId);
  };

  const transfers: Transfer[] = [];

  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(sortDesc);
    debtors.sort(sortDesc);

    const creditor = creditors[0]!;
    const debtor = debtors[0]!;
    const transferAmount = Math.min(creditor.amount, debtor.amount);

    transfers.push({
      fromMemberId: debtor.memberId,
      toMemberId: creditor.memberId,
      amountPaise: transferAmount
    });

    creditor.amount -= transferAmount;
    debtor.amount -= transferAmount;

    if (creditor.amount === 0) {
      creditors.shift();
    }
    if (debtor.amount === 0) {
      debtors.shift();
    }
  }

  return transfers;
}
