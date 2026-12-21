import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'tests/boundary/**/*.test.ts', 'tests/fixtures/**/*.test.ts', 'tests/i18n/**/*.test.ts', 'tests/veri/**/*.test.ts', 'tests/apifootball/**/*.test.ts', 'tests/beta/**/*.test.ts'],
    testTimeout: 30_000,
    maxWorkers: 2,
  },
});
