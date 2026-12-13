import { expect, test } from '@playwright/test';
import { openFollowing } from './home';

/** PNG real de 1×1 px. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

test('adjuntar una imagen → vista previa → publicar → se ve en el timeline → borrar', async ({
  page,
}, testInfo) => {
  // Único aunque corran copias en paralelo (mismo milisegundo): sufijo al azar.
  const id = `i${testInfo.project.name[0]}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Image Tester');
  await page.getByTestId('register-username').fill(id);
  await page.getByTestId('register-email').fill(`${id}@pulse.test`);
  await page.getByTestId('register-password').fill('correct-horse-42');
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/home$/);
  // La URL cambia antes de que termine el refresh del registro: se espera al timeline cargado
  // para no adjuntar mientras el compositor todavía puede re-montarse.
  // "For you" abre por defecto: el timeline propio está en "Following".
  await openFollowing(page);
  await expect(page.getByTestId('timeline-empty')).toBeVisible();

  // Con imagen y sin texto, "Post" se habilita.
  const submit = page.getByTestId('tweet-composer-submit');
  await expect(submit).toBeDisabled();
  await page.getByTestId('tweet-image-input').setInputFiles({
    name: 'pixel.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(page.getByTestId('tweet-image-preview')).toBeVisible();
  await expect(submit).toBeEnabled();
  await submit.click();

  const card = page.getByTestId('tweet-card').first();
  const image = card.getByTestId('tweet-image');
  await expect(image).toHaveAttribute('src', /^\/api\/media\/[0-9a-f-]{36}\.png$/);
  // La imagen carga de verdad desde la API (no quedó rota).
  await expect
    .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBe(1);
  await expect(page.getByTestId('tweet-image-preview')).toHaveCount(0);

  const src = await image.getAttribute('src');
  await card.getByTestId('tweet-delete-button').click();
  // El post se quita al instante (optimista): se espera la confirmación de la API.
  const deleted = page.waitForResponse(
    (res) => res.request().method() === 'DELETE' && res.url().includes('/api/tweets/'),
  );
  await card.getByTestId('tweet-delete-confirm').click();
  expect((await deleted).status()).toBe(204);
  await expect(page.getByTestId('timeline-empty')).toBeVisible();
  // Al borrar el post, el archivo también se borra.
  expect((await page.request.get(src!)).status()).toBe(404);
});
