import { defineConfig, devices } from '@playwright/test';

const CI = Boolean(process.env.CI);
/** Con E2E_BASE_URL la suite corre contra una app ya levantada (p. ej. el contenedor de Render). */
const BASE_URL = process.env.E2E_BASE_URL;

/** E2E contra la app real: levanta la API (compilada) y la web, o reusa las que ya corren. */
export default defineConfig({
  testDir: './e2e',
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  reporter: CI ? 'github' : 'list',
  use: {
    baseURL: BASE_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: BASE_URL
    ? undefined
    : [
        {
          // La API se compila con tsc (Nest necesita la metadata de decoradores) y lee el .env de la raíz.
          command: 'pnpm --filter api build && pnpm --filter api start:prod',
          cwd: '../..',
          url: 'http://localhost:3001/api/health',
          reuseExistingServer: !CI,
          timeout: 120_000,
        },
        {
          // Build de producción y no `next dev`: en dev cada ruta se compila al primer uso y el HMR puede
          // recargar la página en medio de un test (cortando, p. ej., la subida de una imagen).
          command: 'pnpm build && pnpm start',
          url: 'http://localhost:3000',
          reuseExistingServer: !CI,
          timeout: 180_000,
        },
      ],
});
