import { defineConfig } from 'vitest/config';
import { ignoreDecoratorMetadataBranches } from './vitest.decorator-metadata.js';

/**
 * Dos proyectos en una sola corrida de cobertura:
 * - unit: `src/**\/*.spec.ts`, sin base.
 * - integration: `test/**\/*.e2e-spec.ts` contra Postgres (`twitter_test`).
 * `pnpm test` = unit · `pnpm test:e2e` = integration · `pnpm test:cov` = ambos con umbral.
 */
export default defineConfig({
  plugins: [ignoreDecoratorMetadataBranches()],
  // Resuelve los alias de tsconfig.json (incluidos los de `nest g library`).
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // Sin lógica propia: arranque, scripts, cableado de módulos, DTOs y código generado.
      exclude: [
        'src/main.ts',
        'src/scripts/**',
        'src/**/*.module.ts',
        'src/**/*.dto.ts',
        'src/generated/**',
        'src/**/*.spec.ts',
      ],
      thresholds: { lines: 85, statements: 85, functions: 85, branches: 85 },
    },
    projects: [
      {
        extends: true,
        test: { name: 'unit', include: ['src/**/*.spec.ts'] },
      },
      {
        extends: true,
        test: {
          name: 'integration',
          include: ['test/**/*.e2e-spec.ts'],
          // Migraciones una vez por corrida y DATABASE_URL → base de test en cada archivo.
          globalSetup: ['./test/global-setup.ts'],
          setupFiles: ['./test/setup-env.ts'],
          // Todos los archivos comparten twitter_test: corren en serie para no pisarse.
          fileParallelism: false,
        },
      },
    ],
  },
});
