import { z } from 'zod';

export const markSettlementPaidSchema = z
  .object({
    fromMemberId: z.string().min(1, 'fromMemberId is required'),
    toMemberId: z.string().min(1, 'toMemberId is required'),
    amountPaise: z.number().int().positive('amountPaise must be a positive integer')
  })
  .refine((data) => data.fromMemberId !== data.toMemberId, {
    message: 'Payer and recipient must be different members',
    path: ['toMemberId']
  });
