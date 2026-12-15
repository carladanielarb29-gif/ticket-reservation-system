import { z } from 'zod';

/**
 * Client-side rules for the reserve form. They mirror the API's validation so
 * most mistakes are caught before a request is sent - but the server is still
 * the authority, especially on availability, which can change at any moment.
 */
export function buildReservationFormSchema(maxQuantity: number) {
  const maxMessage =
    maxQuantity === 0
      ? 'This tier is sold out'
      : `Only ${maxQuantity} ticket${maxQuantity === 1 ? '' : 's'} available`;

  return z.object({
    quantity: z
      .number({ invalid_type_error: 'Enter how many tickets you want' })
      .int('Quantity must be a whole number')
      .min(1, 'Quantity must be at least 1')
      .max(maxQuantity, maxMessage),
    customerName: z.string().trim().min(1, 'Name is required').max(200, 'Name must be at most 200 characters'),
    customerEmail: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  });
}

export type ReservationFormValues = z.infer<ReturnType<typeof buildReservationFormSchema>>;
