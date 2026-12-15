import { isUuid } from './uuid';

describe('isUuid', () => {
  it.each(['3f1c2a9e-8b7d-4e21-9c55-1a2b3c4d5e01', '3F1C2A9E-8B7D-4E21-9C55-1A2B3C4D5E01'])('accepts %s', (value) => {
    expect(isUuid(value)).toBe(true);
  });

  it.each(['', '123', '3f1c2a9e-8b7d-4e21-9c55-1a2b3c4d5e0', 'zzzzzzzz-8b7d-4e21-9c55-1a2b3c4d5e01', 42, null])(
    'rejects %p',
    (value) => {
      expect(isUuid(value)).toBe(false);
    },
  );
});
