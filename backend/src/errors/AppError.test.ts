import { AppError, ConflictError, GoneError, NotFoundError, ValidationError } from './AppError';

describe('AppError hierarchy', () => {
  it('ValidationError is a 400 carrying field messages', () => {
    const error = new ValidationError({ email: 'invalid' });
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', details: { fields: { email: 'invalid' } } });
  });

  it('NotFoundError is a 404', () => {
    expect(new NotFoundError('Nope')).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'Nope', details: {} });
  });

  it('ConflictError is a 409 with a custom code and details', () => {
    const error = new ConflictError('INSUFFICIENT_AVAILABILITY', 'Not enough', { available: 1, requested: 2 });
    expect(error).toMatchObject({ status: 409, code: 'INSUFFICIENT_AVAILABILITY', details: { available: 1 } });
  });

  it('GoneError is a 410', () => {
    expect(new GoneError('RESERVATION_EXPIRED', 'Too late')).toMatchObject({ status: 410 });
  });

  it('uses the subclass name, which makes logs easier to read', () => {
    expect(new GoneError('X', 'y').name).toBe('GoneError');
  });
});
