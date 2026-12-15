import { EVENT_ID, createFakeDb, makeEvent } from '../testing/fixtures';
import { EventRepository } from './eventRepository';

const repo = new EventRepository();

describe('EventRepository', () => {
  it('findAll returns events ordered by start date', async () => {
    const rows = [makeEvent()];
    const { db, query } = createFakeDb(rows);

    await expect(repo.findAll(db)).resolves.toEqual(rows);
    expect(query.mock.calls[0][0]).toContain('ORDER BY starts_at ASC');
  });

  it('findById returns the matching event', async () => {
    const { db, query } = createFakeDb([makeEvent()]);

    await expect(repo.findById(db, EVENT_ID)).resolves.toEqual(makeEvent());
    expect(query.mock.calls[0][1]).toEqual([EVENT_ID]);
  });

  it('findById returns null when nothing matches', async () => {
    const { db } = createFakeDb([]);
    await expect(repo.findById(db, EVENT_ID)).resolves.toBeNull();
  });

  it('aliases columns to camelCase so rows map straight onto EventRecord', async () => {
    const { db, query } = createFakeDb([]);
    await repo.findAll(db);
    expect(query.mock.calls[0][0]).toContain('starts_at AS "startsAt"');
  });
});
