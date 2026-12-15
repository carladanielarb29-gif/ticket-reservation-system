import { calculateAvailable } from './availability';

describe('calculateAvailable', () => {
  it('is capacity minus confirmed orders minus active holds', () => {
    expect(calculateAvailable({ capacity: 100, confirmedQuantity: 30, heldQuantity: 20 })).toBe(50);
  });

  it('counts confirmed orders and holds the same way', () => {
    expect(calculateAvailable({ capacity: 10, confirmedQuantity: 10, heldQuantity: 0 })).toBe(0);
    expect(calculateAvailable({ capacity: 10, confirmedQuantity: 0, heldQuantity: 10 })).toBe(0);
  });

  it('is the full capacity when nothing is sold or held', () => {
    expect(calculateAvailable({ capacity: 500, confirmedQuantity: 0, heldQuantity: 0 })).toBe(500);
  });

  it('never goes negative', () => {
    expect(calculateAvailable({ capacity: 5, confirmedQuantity: 4, heldQuantity: 3 })).toBe(0);
  });
});
