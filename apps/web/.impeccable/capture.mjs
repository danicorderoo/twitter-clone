// Capturas para la revisión de impeccable: desktop 1440 y mobile 390, claro y oscuro.
// Uso: node .impeccable/capture.mjs [ruta...]   (con la web corriendo en :3000)
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const BASE = process.env.BASE_URL ?? 'http://localhost:3000';
const args = process.argv.slice(2).map((r) => '/' + r.replace(/^.*\//, ''));
const routes = args.length ? args : ['/login', '/register'];
const out = new URL('./review/', import.meta.url);
mkdirSync(out, { recursive: true });

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

const browser = await chromium.launch();
for (const scheme of ['light', 'dark']) {
  for (const vp of viewports) {
    const page = await browser.newPage({
      viewport: { width: vp.width, height: vp.height },
      colorScheme: scheme,
      deviceScaleFactor: 1,
    });
    for (const route of routes) {
      await page.goto(BASE + route, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      // El logotipo termina de construirse en ~1 s.
      await page.waitForTimeout(1500);
      const slug = route.replace(/\W+/g, '') || 'root';
      const file =
        scheme === 'light' && route === routes[0]
          ? `${vp.name}.png`
          : `${vp.name}-${slug}-${scheme}.png`;
      await page.screenshot({ path: fileURLToPath(new URL(file, out)), fullPage: true });
      console.log(file);
    }
    await page.close();
  }
}
await browser.close();
