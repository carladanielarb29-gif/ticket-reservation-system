import type { Queryable } from '../db/postgres';

export interface EventRecord {
  id: string;
  name: string;
  startsAt: Date;
  location: string;
  description: string;
}

const EVENT_COLUMNS = `id, name, starts_at AS "startsAt", location, description`;

export class EventRepository {
  async findAll(db: Queryable): Promise<EventRecord[]> {
    const { rows } = await db.query<EventRecord>(
      `SELECT ${EVENT_COLUMNS} FROM events ORDER BY starts_at ASC, name ASC`,
    );
    return rows;
  }

  async findById(db: Queryable, id: string): Promise<EventRecord | null> {
    const { rows } = await db.query<EventRecord>(`SELECT ${EVENT_COLUMNS} FROM events WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }
}
