import type { Pool } from 'pg';

import { createPool, createTransactionRunner } from './postgres';

function fakePool() {
  const client = { query: jest.fn().mockResolvedValue({ rows: [] }), release: jest.fn() };
  const pool = { connect: jest.fn().mockResolvedValue(client) } as unknown as Pick<Pool, 'connect'>;
  return { pool, client };
}

describe('createTransactionRunner', () => {
  it('wraps the work in BEGIN/COMMIT and hands it the client', async () => {
    const { pool, client } = fakePool();
    const run = createTransactionRunner(pool);

    const result = await run(async (tx) => {
      await tx.query('SELECT 1');
      return 'done';
    });

    expect(result).toBe('done');
    expect(client.query.mock.calls.map((call) => call[0])).toEqual(['BEGIN', 'SELECT 1', 'COMMIT']);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it('rolls back and rethrows when the work fails', async () => {
    const { pool, client } = fakePool();
    const run = createTransactionRunner(pool);

    await expect(
      run(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(client.query.mock.calls.map((call) => call[0])).toEqual(['BEGIN', 'ROLLBACK']);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it('keeps the original error if the rollback also fails', async () => {
    const { pool, client } = fakePool();
    client.query.mockImplementation(async (sql: string) => {
      if (sql === 'ROLLBACK') throw new Error('connection gone');
      return { rows: [] };
    });
    const run = createTransactionRunner(pool);

    await expect(
      run(async () => {
        throw new Error('original');
      }),
    ).rejects.toThrow('original');
    expect(client.release).toHaveBeenCalled();
  });
});

describe('createPool', () => {
  it('creates a pool for the given connection string without connecting eagerly', async () => {
    const pool = createPool('postgres://user:pass@localhost:5432/db');
    expect(pool.options.connectionString).toBe('postgres://user:pass@localhost:5432/db');
    await pool.end();
  });
});
