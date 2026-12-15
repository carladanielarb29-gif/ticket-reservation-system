import { NotFoundError } from '../errors/AppError';
import { EVENT_ID, createFakeDb, createMockRepositories, makeEvent, makeTierUsage } from '../testing/fixtures';
import { EventService } from './eventService';

const OTHER_EVENT_ID = '7a4e9d12-0c3b-4f8a-a1d6-2b3c4d5e6f02';

function setup() {
  const { events, tiers } = createMockRepositories();
  const { db } = createFakeDb();
  return { service: new EventService(db, events, tiers), db, events, tiers };
}

describe('EventService.listEvents', () => {
  it('attaches each event its own tiers with computed availability', async () => {
    const { service, db, events, tiers } = setup();
    events.findAll.mockResolvedValue([makeEvent(), makeEvent({ id: OTHER_EVENT_ID, name: 'Tech Conference' })]);
    tiers.findUsageByEventIds.mockResolvedValue([
      makeTierUsage({ id: 't1', name: 'VIP', capacity: 50, confirmedQuantity: 10, heldQuantity: 5 }),
      makeTierUsage({ id: 't2', name: 'GA', capacity: 100 }),
      makeTierUsage({ id: 't3', eventId: OTHER_EVENT_ID, name: 'Standard', capacity: 20, heldQuantity: 20 }),
    ]);

    const result = await service.listEvents();

    expect(tiers.findUsageByEventIds).toHaveBeenCalledWith(db, [EVENT_ID, OTHER_EVENT_ID]);
    expect(result).toHaveLength(2);
    expect(result[0].tiers.map((t) => [t.name, t.available])).toEqual([
      ['VIP', 35],
      ['GA', 100],
    ]);
    expect(result[0].totalAvailable).toBe(135);
    expect(result[1].tiers).toHaveLength(1);
    expect(result[1].totalAvailable).toBe(0);
  });

  it('returns an empty list when there are no events', async () => {
    const { service, events, tiers } = setup();
    events.findAll.mockResolvedValue([]);
    tiers.findUsageByEventIds.mockResolvedValue([]);

    await expect(service.listEvents()).resolves.toEqual([]);
  });
});

describe('EventService.getEvent', () => {
  it('returns the event with its tiers', async () => {
    const { service, events, tiers } = setup();
    events.findById.mockResolvedValue(makeEvent());
    tiers.findUsageByEventIds.mockResolvedValue([makeTierUsage({ capacity: 50, confirmedQuantity: 1 })]);

    const result = await service.getEvent(EVENT_ID);

    expect(result).toMatchObject({
      id: EVENT_ID,
      name: 'Summer Music Festival',
      startsAt: '2026-10-10T18:00:00.000Z',
      totalAvailable: 49,
    });
  });

  it('throws NotFoundError for an unknown event', async () => {
    const { service, events } = setup();
    events.findById.mockResolvedValue(null);

    await expect(service.getEvent(EVENT_ID)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('throws NotFoundError for a malformed id without querying', async () => {
    const { service, events } = setup();

    await expect(service.getEvent('123')).rejects.toBeInstanceOf(NotFoundError);
    expect(events.findById).not.toHaveBeenCalled();
  });
});
