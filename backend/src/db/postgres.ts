import { Pool, type QueryResult, type QueryResultRow } from 'pg';

/**
 * Anything that can run a query: the pool itself, or a client that has been
 * checked out for a transaction. Repositories only depend on this, so the
 * service decides whether a call runs inside a transaction or not.
 */
export interface Queryable {
  query<R extends QueryResultRow = QueryResultRow>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}

export type TransactionRunner = <T>(work: (tx: Queryable) => Promise<T>) => Promise<T>;

export function createPool(connectionString: string): Pool {
  return new Pool({ connectionString, max: 10 });
}

/**
 * Runs `work` inside BEGIN/COMMIT on a dedicated client. Any throw rolls the
 * whole thing back, which is what lets services use plain `throw` for business
 * rule violations without leaving half-applied writes behind.
 */
export function createTransactionRunner(pool: Pick<Pool, 'connect'>): TransactionRunner {
  return async <T>(work: (tx: Queryable) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await work(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      // If ROLLBACK fails too the connection is probably gone; the original error is the useful one.
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  };
}
