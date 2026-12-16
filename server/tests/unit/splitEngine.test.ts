import { describe, expect, it } from 'vitest';
import {
  SplitEngineError,
  computeBalances,
  minimizeTransfers,
  splitEqual,
  splitExact,
  splitTimeBased
} from '../../src/lib/splitEngine.js';

describe('splitEngine', () => {
  it('handles equal split with remainder deterministically in sorted memberId order', () => {
    const shares = splitEqual(100, ['m_c', 'm_a', 'm_b']);
    expect(shares).toEqual({
      m_a: 34,
      m_b: 33,
      m_c: 33
    });
    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    expect(sum).toBe(100);
  });

  it('rejects exact split when shares do not sum to total', () => {
    expect(() =>
      splitExact(10000, [
        { memberId: 'a', sharePaise: 5000 },
        { memberId: 'b', sharePaise: 4999 }
      ])
    ).toThrow(SplitEngineError);
  });

  it('computes time-based split with late joiner, early leaver, and zero-overlap member', () => {
    // Hotel stay: Jan 1 to Jan 5 (4 nights)
    // A: Jan 1 - Jan 5 => 4 nights
    // B (late joiner): Jan 2 - Jan 5 => 3 nights
    // C (early leaver): Jan 1 - Jan 3 => 2 nights
    // D (zero overlap, joins Jan 5): Jan 5 - Jan 7 => 0 nights
    // Total units = 9 nights, total = 90000 paise (₹900) => 10000 paise/night
    const shares = splitTimeBased(90000, '2026-01-01', '2026-01-05', [
      { memberId: 'A', joinDate: '2026-01-01', leaveDate: '2026-01-05' },
      { memberId: 'B', joinDate: '2026-01-02', leaveDate: '2026-01-05' },
      { memberId: 'C', joinDate: '2026-01-01', leaveDate: '2026-01-03' },
      { memberId: 'D', joinDate: '2026-01-05', leaveDate: '2026-01-07' }
    ]);

    expect(shares).toEqual({
      A: 40000,
      B: 30000,
      C: 20000,
      D: 0
    });
  });

  it('handles single-participant expense', () => {
    const shares = splitEqual(25055, ['solo']);
    expect(shares).toEqual({ solo: 25055 });
  });

  it('rounds time-based splits so shares always sum exactly to totalPaise', () => {
    const total = 100003; // prime-like odd amount in paise
    const shares = splitTimeBased(total, '2026-03-01', '2026-03-06', [
      { memberId: 'm1', joinDate: '2026-03-01', leaveDate: '2026-03-06' }, // 5 nights
      { memberId: 'm2', joinDate: '2026-03-02', leaveDate: '2026-03-06' }, // 4 nights
      { memberId: 'm3', joinDate: '2026-03-01', leaveDate: '2026-03-04' }  // 3 nights
    ]);

    const sum = Object.values(shares).reduce((a, b) => a + b, 0);
    expect(sum).toBe(total);
    expect(Object.values(shares).every((v) => Number.isInteger(v))).toBe(true);
  });

  it('handles multiple payers when computing balances', () => {
    const balances = computeBalances(
      ['A', 'B', 'C'],
      [
        {
          amountPaise: 30000,
          payers: [
            { memberId: 'A', amountPaise: 20000 },
            { memberId: 'B', amountPaise: 10000 }
          ],
          splits: [
            { memberId: 'A', sharePaise: 10000 },
            { memberId: 'B', sharePaise: 10000 },
            { memberId: 'C', sharePaise: 10000 }
          ]
        }
      ]
    );

    expect(balances).toEqual({
      A: 10000,
      B: 0,
      C: -10000
    });
  });

  it('produces zero transfers for an already-settled group', () => {
    const balances = computeBalances(
      ['A', 'B'],
      [
        {
          amountPaise: 10000,
          payers: [{ memberId: 'A', amountPaise: 10000 }],
          splits: [
            { memberId: 'A', sharePaise: 5000 },
            { memberId: 'B', sharePaise: 5000 }
          ]
        }
      ],
      [{ fromMemberId: 'B', toMemberId: 'A', amountPaise: 5000 }]
    );

    expect(balances).toEqual({ A: 0, B: 0 });
    expect(minimizeTransfers(balances)).toEqual([]);
  });

  it('never exceeds n-1 transfers and brings all balances to zero', () => {
    const balances: Record<string, number> = {
      A: 45012,
      B: -12005,
      C: -18007,
      D: 5000,
      E: -20000
    };

    const transfers = minimizeTransfers(balances);
    expect(transfers.length).toBeLessThanOrEqual(Object.keys(balances).length - 1);

    const settled: Record<string, number> = { ...balances };
    for (const t of transfers) {
      settled[t.fromMemberId] = (settled[t.fromMemberId] ?? 0) + t.amountPaise;
      settled[t.toMemberId] = (settled[t.toMemberId] ?? 0) - t.amountPaise;
    }

    for (const val of Object.values(settled)) {
      expect(val).toBe(0);
    }
  });

  it('solves the worked example: A pays 4000, B pays 2000, C pays 1000 where D joined after hotel stay', () => {
    // Members: A, B, C present Jan 1 - Jan 5; D joined Jan 3 - Jan 5 (after Jan 1-3 hotel stay)
    const members = [
      { memberId: 'A', joinDate: '2026-01-01', leaveDate: '2026-01-05' },
      { memberId: 'B', joinDate: '2026-01-01', leaveDate: '2026-01-05' },
      { memberId: 'C', joinDate: '2026-01-01', leaveDate: '2026-01-05' },
      { memberId: 'D', joinDate: '2026-01-03', leaveDate: '2026-01-05' }
    ];

    // Expense 1: Hotel ₹4000 (400000 paise) paid by A, TIME_BASED Jan 1 - Jan 3 (D has 0 overlap)
    const hotelSplits = splitTimeBased(400000, '2026-01-01', '2026-01-03', members);
    expect(hotelSplits).toEqual({
      A: 133334,
      B: 133333,
      C: 133333,
      D: 0
    });

    // Expense 2: Food ₹2000 (200000 paise) paid by B, EQUAL among all 4
    const foodSplits = splitEqual(200000, ['A', 'B', 'C', 'D']);
    expect(foodSplits).toEqual({
      A: 50000,
      B: 50000,
      C: 50000,
      D: 50000
    });

    // Expense 3: Activities ₹1000 (100000 paise) paid by C, EQUAL among all 4
    const activitySplits = splitEqual(100000, ['A', 'B', 'C', 'D']);
    expect(activitySplits).toEqual({
      A: 25000,
      B: 25000,
      C: 25000,
      D: 25000
    });

    const balances = computeBalances(['A', 'B', 'C', 'D'], [
      {
        amountPaise: 400000,
        payers: [{ memberId: 'A', amountPaise: 400000 }],
        splits: Object.entries(hotelSplits).map(([memberId, sharePaise]) => ({
          memberId,
          sharePaise
        }))
      },
      {
        amountPaise: 200000,
        payers: [{ memberId: 'B', amountPaise: 200000 }],
        splits: Object.entries(foodSplits).map(([memberId, sharePaise]) => ({
          memberId,
          sharePaise
        }))
      },
      {
        amountPaise: 100000,
        payers: [{ memberId: 'C', amountPaise: 100000 }],
        splits: Object.entries(activitySplits).map(([memberId, sharePaise]) => ({
          memberId,
          sharePaise
        }))
      }
    ]);

    expect(balances).toEqual({
      A: 191666,
      B: -8333,
      C: -108333,
      D: -75000
    });

    const transfers = minimizeTransfers(balances);
    expect(transfers).toEqual([
      { fromMemberId: 'C', toMemberId: 'A', amountPaise: 108333 },
      { fromMemberId: 'D', toMemberId: 'A', amountPaise: 75000 },
      { fromMemberId: 'B', toMemberId: 'A', amountPaise: 8333 }
    ]);
    expect(transfers.length).toBeLessThanOrEqual(3);
  });
});
