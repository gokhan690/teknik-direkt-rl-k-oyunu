import { defineConfig } from 'vitest/config';

/**
 * Uzun kariyer koşuları: `npm run long` (bkz. tests/long/long.test.ts). Varsayılan test koşusuna, denge testine ve
 * CI'a girmez. Dünya, tohum ve sezon sayısı ortam değişkenleriyle seçilir (LONG_WORLD, LONG_SEEDS, LONG_SEASONS).
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/long/**/*.test.ts'],
    testTimeout: 7_200_000,
    fileParallelism: false,
    reporters: ['default'],
  },
});
