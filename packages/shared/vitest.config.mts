import { defineConfig } from 'vitest/config';

// Solo los tests fuente: `dist/` es la salida compilada que consumen la API y la web.
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
});
