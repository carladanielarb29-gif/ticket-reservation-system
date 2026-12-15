import { EVENT_ID, TIER_ID, createFakeDb, makeTier, makeTierUsage } from '../testing/fixtures';
import { TierRepository } from './tierRepository';

const repo = new TierRepository();

describe('TierRepository', () => {
  describe('usage query', () => {
    it('counts confirmed tickets and only holds that have not expired yet', async () => {
      const { db, query } = createFakeDb([makeTierUsage()]);

      await repo.getUsage(db, TIER_ID);

      const sql: string = query.mock.calls[0][0];
      expect(sql).toMatch(/FILTER \(WHERE r\.status = 'confirmed'\)/);
      expect(sql).toMatch(/FILTER \(WHERE r\.status = 'held' AND r\.expires_at > now\(\)\)/);
      // Cancelled and expired rows must never reduce availability.
      expect(sql).toMatch(/r\.status IN \('held', 'confirmed'\)/);
      expect(query.mock.calls[0][1]).toEqual([TIER_ID]);
    });

    it('returns null when the tier does not exist', async () => {
      const { db } = createFakeDb([]);
      await expect(repo.getUsage(db, TIER_ID)).resolves.toBeNull();
    });
  });

  describe('findUsageByEventIds', () => {
    it('fetches every tier for the given events in one query', async () => {
      const rows = [makeTierUsage()];
      const { db, query } = createFakeDb(rows);

      await expect(repo.findUsageByEventIds(db, [EVENT_ID])).resolves.toEqual(rows);
      expect(query.mock.calls[0][0]).toContain('t.event_id = ANY($1::uuid[])');
      expect(query.mock.calls[0][1]).toEqual([[EVENT_ID]]);
    });

    it('skips the query entirely for an empty list', async () => {
      const { db, query } = createFakeDb();
      await expect(repo.findUsageByEventIds(db, [])).resolves.toEqual([]);
      expect(query).not.toHaveBeenCalled();
    });
  });

  describe('lockForEvent', () => {
    it('locks the tier row and scopes it to the event', async () => {
      const { db, query } = createFakeDb([makeTier()]);

      await expect(repo.lockForEvent(db, EVENT_ID, TIER_ID)).resolves.toEqual(makeTier());
      expect(query.mock.calls[0][0]).toMatch(/WHERE t\.id = \$1 AND t\.event_id = \$2 FOR UPDATE/);
      expect(query.mock.calls[0][1]).toEqual([TIER_ID, EVENT_ID]);
    });

    it('returns null when the tier belongs to another event', async () => {
      const { db } = createFakeDb([]);
      await expect(repo.lockForEvent(db, EVENT_ID, TIER_ID)).resolves.toBeNull();
    });
  });
});
