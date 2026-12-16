import { z } from 'zod';

export const createTripSchema = z
  .object({
    name: z.string().trim().min(2, 'Trip name must be at least 2 characters').max(120),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    currency: z.string().trim().min(3).max(5).default('INR')
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'End date must be on or after start date',
    path: ['endDate']
  });

export const updateTripSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    startDate: z.coerce.date().optional(),
    endDate: z.coerce.date().optional(),
    currency: z.string().trim().min(3).max(5).optional()
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.endDate >= data.startDate;
      }
      return true;
    },
    {
      message: 'End date must be on or after start date',
      path: ['endDate']
    }
  );

export const joinTripSchema = z.object({
  inviteCode: z.string().trim().min(1, 'Invite code is required').max(256)
});
