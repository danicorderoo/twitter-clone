import { expect, test } from '@playwright/test';

test('pestañas de /home: "For you" por defecto, "Following" se recuerda y se maneja con flechas', async ({
  page,
}, testInfo) => {
  const id = `h${testInfo.project.name[0]}${Date.now().toString(36)}`.slice(0, 15);
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Tabs Tester');
  await page.getByTestId('register-username').fill(id);
  await page.getByTestId('register-email').fill(`${id}@pulse.test`);
  await page.getByTestId('register-password').fill('correct-horse-42');
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/home$/);

  const forYou = page.getByRole('tab', { name: 'For you' });
  const following = page.getByRole('tab', { name: 'Following' });
  await expect(forYou).toHaveAttribute('aria-selected', 'true');
  // La URL cambia antes de que termine el refresh del registro: se espera al feed cargado para no
  // escribir mientras el compositor todavía puede re-montarse.
  await expect(page.getByRole('feed', { name: 'For you' })).toBeVisible();

  // Un post propio entra en "For you" (que incluye todo Pulse) y queda arriba.
  const content = `Tabs check ${id}`;
  await page.getByTestId('tweet-composer-input').fill(content);
  const posted = page.waitForResponse(
    (res) => res.request().method() === 'POST' && res.url().endsWith('/api/tweets'),
  );
  await page.getByTestId('tweet-composer-submit').click();
  expect((await posted).status()).toBe(201);
  const panel = page.getByRole('tabpanel');
  await expect(panel.getByTestId('tweet-card').filter({ hasText: content })).toBeVisible();

  // "Following" muestra el timeline propio, donde también está.
  await following.click();
  await expect(following).toHaveAttribute('aria-selected', 'true');
  await expect(panel.getByTestId('tweet-card').first()).toContainText(content);

  // Se recuerda al recargar.
  await page.reload();
  await expect(following).toHaveAttribute('aria-selected', 'true');
  await expect(panel.getByTestId('tweet-card').first()).toContainText(content);

  // Flechas con el foco en la lista de pestañas.
  await following.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(forYou).toHaveAttribute('aria-selected', 'true');
  // La URL cambia antes de que termine el refresh del registro: se espera al feed cargado para no
  // escribir mientras el compositor todavía puede re-montarse.
  await expect(page.getByRole('feed', { name: 'For you' })).toBeVisible();
  await expect(forYou).toBeFocused();
});
