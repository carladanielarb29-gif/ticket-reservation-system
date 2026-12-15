import { parseApiError } from './apiError';

describe('parseApiError', () => {
  it('reads our API error body', () => {
    const parsed = parseApiError({
      status: 409,
      data: { error: { code: 'INSUFFICIENT_AVAILABILITY', message: 'Only 1 left', available: 1, requested: 3 } },
    });

    expect(parsed).toEqual({
      status: 409,
      code: 'INSUFFICIENT_AVAILABILITY',
      message: 'Only 1 left',
      fields: {},
      details: { available: 1, requested: 3 },
    });
  });

  it('extracts field-level validation messages', () => {
    const parsed = parseApiError({
      status: 400,
      data: { error: { code: 'VALIDATION_ERROR', message: 'Invalid', fields: { quantity: 'must be positive' } } },
    });

    expect(parsed.fields).toEqual({ quantity: 'must be positive' });
  });

  it('copes with an HTTP error that has no JSON body', () => {
    expect(parseApiError({ status: 502, data: '<html>Bad gateway</html>' })).toMatchObject({
      status: 502,
      message: 'Request failed (502). Please try again.',
    });
  });

  it('explains network failures', () => {
    expect(parseApiError({ status: 'FETCH_ERROR', error: 'TypeError: Failed to fetch' })).toMatchObject({
      status: null,
      code: 'NETWORK_ERROR',
      message: expect.stringMatching(/couldn't reach the server/i),
    });
  });

  it('uses the message of a serialized JS error', () => {
    expect(parseApiError({ name: 'Error', message: 'Boom' }).message).toBe('Boom');
  });

  it.each([undefined, null, 'weird', {}])('falls back to a generic message for %p', (input) => {
    expect(parseApiError(input).message).toBe('Something went wrong. Please try again.');
  });
});
