import { defineConfig } from 'vitest/config';

/**
 * Ölçüm deneyleri (oyun planları): `npx vitest run --config vitest.lab.config.ts`. Varsayılan test koşusuna ve
 * denge testine girmez; sonuçları `scratch/lab/` altına markdown olarak yazar. Deney seçimi ve tohum sayısı
 * ortam değişkenleriyle: LAB=grid,all22,score,paths,dials ve SEEDS=36 (bkz. tests/lab/plans.lab.ts).
 */
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/lab/**/*.lab.ts'],
    testTimeout: 3_600_000,
    fileParallelism: false,
    reporters: ['default'],
  },
});
