import { seedEvents } from './seedData';

describe('seed data', () => {
  it('matches the four events from the brief', () => {
    expect(seedEvents.map((e) => [e.name, e.tiers.length])).toEqual([
      ['Summer Music Festival', 3],
      ['Tech Conference 2026', 2],
      ['Comedy Night', 2],
      ['Art Exhibition Opening', 2],
    ]);
  });

  it('stores prices as integer cents', () => {
    const vip = seedEvents[0].tiers[0];
    expect(vip).toMatchObject({ name: 'VIP', priceCents: 15000, capacity: 50 });
    for (const tier of seedEvents.flatMap((e) => e.tiers)) {
      expect(Number.isInteger(tier.priceCents)).toBe(true);
    }
  });

  it('uses unique ids', () => {
    const ids = seedEvents.flatMap((e) => [e.id, ...e.tiers.map((t) => t.id)]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
