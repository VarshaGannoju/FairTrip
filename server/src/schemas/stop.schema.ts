import { z } from 'zod';

export const travelModeEnum = z.enum(['car', 'bus', 'train', 'flight', 'bike', 'walk']);

export const createStopSchema = z
  .object({
    name: z.string().trim().min(1, 'Stop name is required').max(120),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    arrivalAt: z.coerce.date(),
    departureAt: z.coerce.date(),
    travelMode: travelModeEnum,
    orderIndex: z.number().int().min(0).optional()
  })
  .refine((data) => data.departureAt >= data.arrivalAt, {
    message: 'Departure time must be on or after arrival time',
    path: ['departureAt']
  });

export const updateStopSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    lat: z.number().min(-90).max(90).optional(),
    lng: z.number().min(-180).max(180).optional(),
    arrivalAt: z.coerce.date().optional(),
    departureAt: z.coerce.date().optional(),
    travelMode: travelModeEnum.optional(),
    orderIndex: z.number().int().min(0).optional()
  })
  .refine(
    (data) => {
      if (data.arrivalAt && data.departureAt) {
        return data.departureAt >= data.arrivalAt;
      }
      return true;
    },
    {
      message: 'Departure time must be on or after arrival time',
      path: ['departureAt']
    }
  );

export const reorderStopsSchema = z.object({
  stopIds: z.array(z.string().min(1)).min(1, 'At least one stop ID is required')
});
