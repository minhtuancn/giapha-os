// Tests that need a real PostgreSQL. Run through scripts/verify.sh, which
// creates a throwaway database, or with TEST_DATABASE_URL set.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const base = require('./jest.config.js');

module.exports = {
  ...base,
  testMatch: ['**/__tests__/**/*.dbtest.ts'],
  setupFiles: ['<rootDir>/__tests__/db/env.ts'],
  setupFilesAfterEnv: [...(base.setupFilesAfterEnv ?? []), '<rootDir>/__tests__/db/after.ts'],
  coverageThreshold: undefined,
  // jose ships ES modules only; use the real one here, to check real tokens.
  transform: {
    '^.+\\.[tj]sx?$': ['ts-jest', { isolatedModules: true, tsconfig: { jsx: 'react-jsx', esModuleInterop: true, allowJs: true } }],
  },
  transformIgnorePatterns: ['node_modules/(?!.*jose)'],
};
