import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/balance/**/*.test.ts'],
    testTimeout: 600_000,
    // Süre ölçümleri birbirini etkilemesin diye dosyalar sırayla koşar.
    fileParallelism: false,
    reporters: ['default'],
  },
});
