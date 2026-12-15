import { createFakeTransactionRunner } from '../testing/fixtures';
import { seedDatabase } from './seed';
import { seedEvents } from './seedData';

describe('seedDatabase', () => {
  it('inserts every event and tier without overwriting existing rows', async () => {
    const { tx, runInTransaction } = createFakeTransactionRunner();
    const query = tx.query as jest.Mock;

    await seedDatabase(runInTransaction);

    const tierCount = seedEvents.reduce((sum, event) => sum + event.tiers.length, 0);
    expect(query).toHaveBeenCalledTimes(seedEvents.length + tierCount);
    for (const [sql] of query.mock.calls) {
      expect(sql).toContain('ON CONFLICT (id) DO NOTHING');
    }
  });

  it('runs inside a single transaction', async () => {
    const { runInTransaction } = createFakeTransactionRunner();
    await seedDatabase(runInTransaction, []);
    expect(runInTransaction).toHaveBeenCalledTimes(1);
  });
});
