import { z } from 'zod';

import { ValidationError } from '../errors/AppError';
import { parseOrThrow, toFieldErrors } from './parse';

const schema = z.object({
  name: z.string().min(1, 'name is required').min(3, 'name is too short'),
  nested: z.object({ count: z.number() }).optional(),
});

describe('toFieldErrors', () => {
  it('keeps only the first message per field and joins nested paths', () => {
    const result = schema.safeParse({ name: '', nested: { count: 'x' } });
    if (result.success) throw new Error('expected failure');

    expect(toFieldErrors(result.error)).toEqual({
      name: 'name is required',
      'nested.count': 'Expected number, received string',
    });
  });

  it('reports a missing or non-object body under "body"', () => {
    const result = schema.safeParse(undefined);
    if (result.success) throw new Error('expected failure');

    expect(toFieldErrors(result.error)).toHaveProperty('body');
  });
});

describe('parseOrThrow', () => {
  it('returns the parsed data on success', () => {
    expect(parseOrThrow(schema, { name: 'Ada' })).toEqual({ name: 'Ada' });
  });

  it('throws a ValidationError with field messages on failure', () => {
    expect(() => parseOrThrow(schema, { name: 'Al' })).toThrow(ValidationError);
    try {
      parseOrThrow(schema, { name: 'Al' });
    } catch (err) {
      expect((err as ValidationError).details).toEqual({ fields: { name: 'name is too short' } });
    }
  });
});
