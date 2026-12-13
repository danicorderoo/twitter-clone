import { expect, test } from '@playwright/test';
import { openFollowing } from './home';

/** PNG real de 1×1 px. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const MEDIA = /^\/api\/media\/[0-9a-f-]{36}\.png$/;

test('subir una foto de perfil → se ve en la cabecera sin recargar y en mis posts', async ({
  page,
  request,
}, testInfo) => {
  const id = `a${testInfo.project.name[0]}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Avatar Tester');
  await page.getByTestId('register-username').fill(id);
  await page.getByTestId('register-email').fill(`${id}@pulse.test`);
  await page.getByTestId('register-password').fill('correct-horse-42');
  await page.getByTestId('register-submit').click();
  // "For you" abre por defecto: el timeline propio está en "Following".
  await openFollowing(page);
  await expect(page.getByTestId('timeline-empty')).toBeVisible();

  // Un post propio, para ver después la foto en la tarjeta.
  await page.getByTestId('tweet-composer-input').fill('Hello with a face');
  await page.getByTestId('tweet-composer-submit').click();
  await expect(page.getByTestId('tweet-card').first()).not.toHaveAttribute('aria-busy');

  await page.goto(`/${id}`);
  const header = page.getByTestId('profile-header');
  await expect(header.locator('img')).toHaveCount(0); // iniciales

  await page.getByTestId('edit-profile-button').click();
  await page.getByTestId('avatar-input').setInputFiles({
    name: 'me.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(page.getByTestId('avatar-upload-button')).toHaveText('Change photo');
  await page.getByTestId('edit-profile-submit').click();
  await expect(page.getByTestId('edit-display-name')).toBeHidden();

  // La cabecera (render del servidor) muestra la foto sin recargar, y la imagen carga de verdad.
  // El diálogo (cerrado) también vive dentro de la cabecera, con su vista previa: la foto del
  // perfil es la primera.
  const photo = header.getByTestId('avatar-image').first().locator('img');
  await expect(photo).toHaveAttribute('src', MEDIA);
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBe(1);
  const src = await photo.getAttribute('src');

  // La misma foto en la tarjeta del post.
  await expect(page.getByTestId('tweet-card').first().locator('img').first()).toHaveAttribute(
    'src',
    src!,
  );

  // Reemplazarla borra el archivo anterior.
  await page.getByTestId('edit-profile-button').click();
  await page.getByTestId('avatar-input').setInputFiles({
    name: 'me2.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await page.getByTestId('edit-profile-submit').click();
  await expect(photo).not.toHaveAttribute('src', src!);
  expect((await request.get(src!)).status()).toBe(404);
});
