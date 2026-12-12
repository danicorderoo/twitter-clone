import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Migraciones una vez por corrida y DATABASE_URL → base de test en cada archivo.
    globalSetup: ['./test/global-setup.ts'],
    setupFiles: ['./test/setup-env.ts'],
    // Todos los archivos comparten twitter_test: corren en serie para no pisarse.
    fileParallelism: false,
  },
});
