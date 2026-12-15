import { EVENT_ID, TIER_ID } from '../testing/fixtures';
import { toFieldErrors } from './parse';
import { createReservationSchema } from './reservationSchemas';

const valid = {
  eventId: EVENT_ID,
  tierId: TIER_ID,
  quantity: 2,
  customerName: 'Ada Lovelace',
  customerEmail: 'ada@example.com',
};

function errorsFor(body: unknown) {
  const result = createReservationSchema.safeParse(body);
  return result.success ? {} : toFieldErrors(result.error);
}

describe('createReservationSchema', () => {
  it('accepts a valid body and trims strings', () => {
    const result = createReservationSchema.parse({
      ...valid,
      customerName: '  Ada  ',
      customerEmail: ' ada@example.com ',
    });
    expect(result).toEqual({ ...valid, customerName: 'Ada' });
  });

  it('requires every field', () => {
    expect(errorsFor({})).toEqual({
      eventId: 'eventId is required',
      tierId: 'tierId is required',
      quantity: 'quantity is required',
      customerName: 'customerName is required',
      customerEmail: 'customerEmail is required',
    });
  });

  it.each([0, -1, 1.5])('rejects quantity %p', (quantity) => {
    expect(errorsFor({ ...valid, quantity })).toEqual({ quantity: 'quantity must be a positive integer' });
  });

  it('does not coerce numeric strings', () => {
    expect(errorsFor({ ...valid, quantity: '2' })).toEqual({ quantity: 'quantity must be a number' });
  });

  it.each(['not-an-email', 'a@', '@b.com'])('rejects email %p', (customerEmail) => {
    expect(errorsFor({ ...valid, customerEmail })).toEqual({
      customerEmail: 'customerEmail must be a valid email address',
    });
  });

  it('rejects a blank name', () => {
    expect(errorsFor({ ...valid, customerName: '   ' })).toEqual({ customerName: 'customerName is required' });
  });

  it('rejects malformed ids', () => {
    expect(errorsFor({ ...valid, eventId: '1', tierId: 'abc' })).toEqual({
      eventId: 'eventId must be a valid id',
      tierId: 'tierId must be a valid id',
    });
  });
});
