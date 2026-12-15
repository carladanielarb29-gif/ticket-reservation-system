/**
 * Integration tests: the full HTTP stack against real PostgreSQL and MongoDB.
 * Start the databases first (`docker compose up -d postgres mongo`), see README.
 *
 * @type {import('jest').Config}
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/integration'],
  testMatch: ['**/*.int.test.ts'],
  testTimeout: 30000,
};
