import { createFakeTransactionRunner } from '../testing/fixtures';
import { migrations, runMigrations } from './migrations';

function setup(alreadyApplied: string[]) {
  const { tx, runInTransaction } = createFakeTransactionRunner();
  const query = tx.query as jest.Mock;
  query.mockImplementation(async (sql: string) =>
    sql.startsWith('SELECT id FROM schema_migrations')
      ? { rows: alreadyApplied.map((id) => ({ id })) }
      : { rows: [] },
  );
  return { runInTransaction, query };
}

const list = [
  { id: '001_a', sql: 'CREATE TABLE a ()' },
  { id: '002_b', sql: 'CREATE TABLE b ()' },
];

describe('runMigrations', () => {
  it('applies only the migrations that have not run yet, in order', async () => {
    const { runInTransaction, query } = setup(['001_a']);

    const applied = await runMigrations(runInTransaction, list);

    expect(applied).toEqual(['002_b']);
    const statements = query.mock.calls.map((call) => call[0]);
    expect(statements).not.toContain('CREATE TABLE a ()');
    expect(statements).toContain('CREATE TABLE b ()');
    expect(query).toHaveBeenCalledWith('INSERT INTO schema_migrations (id) VALUES ($1)', ['002_b']);
  });

  it('takes an advisory lock before reading what is applied', async () => {
    const { runInTransaction, query } = setup([]);

    await runMigrations(runInTransaction, list);

    expect(query.mock.calls[0][0]).toContain('pg_advisory_xact_lock');
  });

  it('is a no-op when everything is applied', async () => {
    const { runInTransaction } = setup(['001_a', '002_b']);
    await expect(runMigrations(runInTransaction, list)).resolves.toEqual([]);
  });

  it('ships a schema that guards the core invariants', () => {
    const schema = migrations.map((m) => m.sql).join('\n');
    expect(schema).toContain('CHECK (quantity > 0)');
    expect(schema).toContain('CHECK (capacity >= 0)');
    expect(schema).toContain("CHECK ((status = 'confirmed') = (order_id IS NOT NULL))");
  });
});
