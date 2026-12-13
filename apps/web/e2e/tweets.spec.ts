import { expect, test } from '@playwright/test';
import { openFollowing } from './home';

/** Usuario nuevo por proyecto y corrida: el registro deja la sesión iniciada (sin pasar por el login). */
function uniqueUser(project: string) {
  const id = `t${project[0]}${Date.now().toString(36)}`.slice(0, 15);
  return {
    username: id,
    email: `${id}@pulse.test`,
    displayName: 'Post Tester',
    password: 'correct-horse-42',
  };
}

test.describe('Posts y timeline', () => {
  test('timeline vacío → publicar → aparece primero → borrar', async ({ page }, testInfo) => {
    const user = uniqueUser(testInfo.project.name);
    await page.goto('/register');
    await page.getByTestId('register-display-name').fill(user.displayName);
    await page.getByTestId('register-username').fill(user.username);
    await page.getByTestId('register-email').fill(user.email);
    await page.getByTestId('register-password').fill(user.password);
    await page.getByTestId('register-submit').click();
    await expect(page).toHaveURL(/\/home$/);

    // "For you" abre por defecto: el timeline propio está en "Following".
    await openFollowing(page);
    await expect(page.getByTestId('timeline-empty')).toBeVisible();

    const input = page.getByTestId('tweet-composer-input');
    await input.fill('First post on Pulse 🚀');
    await expect(page.getByTestId('tweet-char-counter')).toHaveText('259');
    await page.getByTestId('tweet-composer-submit').click();

    await expect(input).toHaveValue('');
    const first = page.getByTestId('tweet-card').first();
    await expect(first).toContainText('First post on Pulse 🚀');
    await expect(first).toContainText(`@${user.username}`);

    await input.fill('Second post');
    await page.getByTestId('tweet-composer-submit').click();
    await expect(page.getByTestId('tweet-card').first()).toContainText('Second post');
    // El post aparece al instante (optimista): se recarga recién cuando la API lo confirmó, si no
    // la recarga corta el request en vuelo.
    await expect(page.getByTestId('tweet-card').first()).not.toHaveAttribute('aria-busy');

    // Persiste: tras recargar sigue ahí, del más nuevo al más viejo.
    await page.reload();
    await expect(page.getByTestId('tweet-card')).toHaveText([/Second post/, /First post on Pulse/]);

    await page.getByTestId('tweet-card').first().getByTestId('tweet-delete-button').click();
    await page.getByTestId('tweet-delete-confirm').click();
    await expect(page.getByTestId('tweet-card')).toHaveCount(1);
    await expect(page.getByTestId('tweet-card').first()).toContainText('First post on Pulse');
  });
});
