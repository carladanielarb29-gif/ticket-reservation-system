import type { Queryable } from '../db/postgres';
import { NotFoundError } from '../errors/AppError';
import type { EventRepository } from '../repositories/eventRepository';
import type { TierRepository, TierUsage } from '../repositories/tierRepository';
import { isUuid } from '../utils/uuid';
import { toEventView, type EventView } from '../views/mappers';

export class EventService {
  constructor(
    private readonly db: Queryable,
    private readonly events: EventRepository,
    private readonly tiers: TierRepository,
  ) {}

  async listEvents(): Promise<EventView[]> {
    const events = await this.events.findAll(this.db);
    const tiers = await this.tiers.findUsageByEventIds(
      this.db,
      events.map((event) => event.id),
    );

    const tiersByEvent = new Map<string, TierUsage[]>();
    for (const tier of tiers) {
      const list = tiersByEvent.get(tier.eventId) ?? [];
      list.push(tier);
      tiersByEvent.set(tier.eventId, list);
    }

    return events.map((event) => toEventView(event, tiersByEvent.get(event.id) ?? []));
  }

  async getEvent(id: string): Promise<EventView> {
    // A malformed id can't match anything, and passing it to Postgres would just raise a cast error.
    if (!isUuid(id)) throw new NotFoundError('Event not found');

    const event = await this.events.findById(this.db, id);
    if (!event) throw new NotFoundError('Event not found');

    const tiers = await this.tiers.findUsageByEventIds(this.db, [event.id]);
    return toEventView(event, tiers);
  }
}
