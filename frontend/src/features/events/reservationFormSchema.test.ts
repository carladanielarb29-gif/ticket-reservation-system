import { buildReservationFormSchema } from './reservationFormSchema';

const valid = { quantity: 2, customerName: 'Ada', customerEmail: 'ada@example.com' };

function firstError(schema: ReturnType<typeof buildReservationFormSchema>, input: unknown) {
  const result = schema.safeParse(input);
  return result.success ? null : result.error.issues[0].message;
}

describe('buildReservationFormSchema', () => {
  it('accepts a valid reservation', () => {
    expect(buildReservationFormSchema(5).parse(valid)).toEqual(valid);
  });

  it('caps quantity at the current availability', () => {
    const schema = buildReservationFormSchema(1);
    expect(firstError(schema, { ...valid, quantity: 2 })).toBe('Only 1 ticket available');
  });

  it('explains when the tier is sold out', () => {
    expect(firstError(buildReservationFormSchema(0), { ...valid, quantity: 1 })).toBe('This tier is sold out');
  });

  it.each([
    [{ ...valid, quantity: 1.5 }, 'Quantity must be a whole number'],
    [{ ...valid, quantity: Number.NaN }, 'Enter how many tickets you want'],
    [{ ...valid, customerName: '   ' }, 'Name is required'],
    [{ ...valid, customerEmail: 'nope' }, 'Enter a valid email address'],
  ])('rejects %o', (input, message) => {
    expect(firstError(buildReservationFormSchema(5), input)).toBe(message);
  });
});
