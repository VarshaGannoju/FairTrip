import { z } from 'zod';

export const expenseCategoryEnum = z.enum([
  'hotel',
  'food',
  'transport',
  'activities',
  'shopping',
  'other'
]);

export const splitMethodEnum = z.enum(['EQUAL', 'EXACT', 'TIME_BASED']);

const payerSchema = z.object({
  memberId: z.string().min(1),
  amountPaise: z.number().int().positive('Payer amount must be a positive integer in paise')
});

const exactShareSchema = z.object({
  memberId: z.string().min(1),
  sharePaise: z.number().int().nonnegative('Share must be a non-negative integer in paise')
});

const baseExpenseSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140),
  amountPaise: z.number().int().positive('Amount must be a positive integer in paise'),
  category: expenseCategoryEnum,
  date: z.coerce.date(),
  stopId: z.string().min(1).nullable().optional(),
  splitMethod: splitMethodEnum,
  payers: z.array(payerSchema).min(1, 'At least one payer is required'),
  participantIds: z.array(z.string().min(1)).optional(),
  exactShares: z.array(exactShareSchema).optional(),
  rangeStart: z.coerce.date().nullable().optional(),
  rangeEnd: z.coerce.date().nullable().optional()
});

function validateExpenseRules(
  data: z.infer<typeof baseExpenseSchema>,
  ctx: z.RefinementCtx
): void {
  const payersSum = data.payers.reduce((acc, p) => acc + p.amountPaise, 0);
  if (payersSum !== data.amountPaise) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: `Sum of payer amounts (${payersSum}) must equal total amountPaise (${data.amountPaise})`,
      path: ['payers']
    });
  }

  const payerIds = data.payers.map((p) => p.memberId);
  if (new Set(payerIds).size !== payerIds.length) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Duplicate payers are not allowed',
      path: ['payers']
    });
  }

  if (data.splitMethod === 'EQUAL') {
    if (!data.participantIds || data.participantIds.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'participantIds is required for EQUAL split',
        path: ['participantIds']
      });
    }
  } else if (data.splitMethod === 'EXACT') {
    if (!data.exactShares || data.exactShares.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'exactShares is required for EXACT split',
        path: ['exactShares']
      });
    } else {
      const shareSum = data.exactShares.reduce((acc, s) => acc + s.sharePaise, 0);
      if (shareSum !== data.amountPaise) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Exact shares sum (${shareSum}) must equal total amountPaise (${data.amountPaise})`,
          path: ['exactShares']
        });
      }
    }
  } else if (data.splitMethod === 'TIME_BASED') {
    if (!data.rangeStart || !data.rangeEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'rangeStart and rangeEnd are required for TIME_BASED split',
        path: ['rangeStart']
      });
    } else if (data.rangeEnd < data.rangeStart) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'rangeEnd must be on or after rangeStart',
        path: ['rangeEnd']
      });
    }
  }
}

export const createExpenseSchema = baseExpenseSchema.superRefine(validateExpenseRules);
export const updateExpenseSchema = baseExpenseSchema.superRefine(validateExpenseRules);
