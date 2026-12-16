import { z } from 'zod';

export const inviteMemberSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  joinDate: z.coerce.date().optional(),
  leaveDate: z.coerce.date().optional()
});

export const updateMemberSchema = z
  .object({
    joinDate: z.coerce.date().optional(),
    leaveDate: z.coerce.date().optional()
  })
  .refine(
    (data) => {
      if (data.joinDate && data.leaveDate) {
        return data.leaveDate >= data.joinDate;
      }
      return true;
    },
    {
      message: 'Leave date must be on or after join date',
      path: ['leaveDate']
    }
  );
