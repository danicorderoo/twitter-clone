import { expect, test } from '@playwright/test';
import { openFollowing } from './home';

/**
 * Atajos de teclado (spec 07, req. 6) con el navegador real: foco, scroll y diálogos nativos.
 * Solo desktop: en mobile no hay teclado físico.
 */
test('atajos: j/k recorren posts, l da like, n, / y ? abren lo suyo', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'atajos de teclado: solo desktop');
  const id = `k${Date.now().toString(36)}`.slice(0, 15);
  const register = await page.request.post('/api/auth/register', {
    data: {
      displayName: 'Keys',
      username: id,
      email: `${id}@pulse.test`,
      password: 'correct-horse-42',
    },
  });
  expect(register.status()).toBe(201);
  // Tres posts propios: el timeline incluye los de una misma (el más nuevo primero).
  for (const n of [1, 2, 3]) {
    const res = await page.request.post('/api/tweets', { data: { content: `Shortcut post ${n}` } });
    expect(res.status()).toBe(201);
  }

  await page.goto('/home');
  // "For you" abre por defecto: los tres posts propios se recorren en "Following".
  await openFollowing(page);
  const cards = page.getByTestId('tweet-card');
  await expect(cards).toHaveCount(3);
  // Que el foco no empiece en un campo (ahí los atajos se ignoran).
  await page.locator('body').click({ position: { x: 5, y: 400 } });

  await page.keyboard.press('j');
  await expect(cards.nth(0)).toBeFocused();
  await page.keyboard.press('j');
  await expect(cards.nth(1)).toBeFocused();
  await expect(cards.nth(1)).toContainText('Shortcut post 2');
  await page.keyboard.press('k');
  await expect(cards.nth(0)).toBeFocused();
  await page.keyboard.press('j');

  // l: like al enfocado, con la misma lógica optimista del botón.
  const liked = page.waitForResponse(
    (res) => res.request().method() === 'PUT' && res.url().endsWith('/like'),
  );
  await page.keyboard.press('l');
  await expect(cards.nth(1).getByTestId('like-button')).toHaveAttribute('aria-pressed', 'true');
  expect((await liked).ok()).toBe(true);

  // n: compositor; con el diálogo abierto, las letras son texto.
  await page.keyboard.press('n');
  const compose = page.getByTestId('compose-dialog');
  await expect(compose).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(compose).toBeHidden();

  // ?: ayuda con la lista; Escape la cierra.
  await page.keyboard.press('Shift+Slash');
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(help).toBeVisible();
  await expect(help.locator('kbd')).toHaveCount(7);
  await expect(help).toContainText('Reply to the focused post');
  await page.keyboard.press('Escape');
  await expect(help).toBeHidden();

  // /: búsqueda de la columna derecha; escribir ahí no dispara atajos.
  await page.keyboard.press('/');
  const search = page.getByTestId('aside-search-input');
  await expect(search).toBeFocused();
  await page.keyboard.type('jn');
  await expect(search).toHaveValue('jn');
  await expect(compose).toBeHidden();
});
