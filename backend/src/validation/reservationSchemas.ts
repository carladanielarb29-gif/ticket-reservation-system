import { z } from 'zod';

import { UUID_PATTERN } from '../utils/uuid';

const requiredString = (field: string) =>
  z.string({ required_error: `${field} is required`, invalid_type_error: `${field} must be a string` });

const uuidField = (field: string) => requiredString(field).regex(UUID_PATTERN, `${field} must be a valid id`);

export const createReservationSchema = z.object({
  eventId: uuidField('eventId'),
  tierId: uuidField('tierId'),
  // No coercion on purpose: "2" is a client bug we'd rather surface than paper over.
  quantity: z
    .number({ required_error: 'quantity is required', invalid_type_error: 'quantity must be a number' })
    .int('quantity must be a positive integer')
    .positive('quantity must be a positive integer'),
  customerName: requiredString('customerName')
    .trim()
    .min(1, 'customerName is required')
    .max(200, 'customerName must be at most 200 characters'),
  customerEmail: requiredString('customerEmail')
    .trim()
    .min(1, 'customerEmail is required')
    .max(254, 'customerEmail is too long')
    .email('customerEmail must be a valid email address'),
});

export type CreateReservationBody = z.infer<typeof createReservationSchema>;
