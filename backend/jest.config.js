/**
 * Unit tests: everything under src/ with its dependencies mocked at the module boundary.
 * No database needed - these run anywhere with `npm test`.
 *
 * @type {import('jest').Config}
 */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts'],
  clearMocks: true,
  restoreMocks: true,
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.test.ts',
    '!src/testing/**',
    '!src/index.ts',
    '!src/scripts/**',
  ],
};
