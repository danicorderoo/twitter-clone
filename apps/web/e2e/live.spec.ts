import { expect, test } from '@playwright/test';
import { openFollowing } from './home';

/** Username único aunque corran copias en paralelo (mismo milisegundo): sufijo al azar. */
const uniqueId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 15);

const PASSWORD = 'correct-horse-42';

test('posts en vivo: otra cuenta publica → "Show 1 post" → aparece arriba; en "For you", la pestaña lleva la cuenta', async ({
  page,
  request,
}, testInfo) => {
  const project = testInfo.project.name[0];
  // Dos sesiones: la autora por la API (`request` tiene sus propias cookies) y quien lee, en la página.
  const author = uniqueId(`l${project}`);
  expect(
    (
      await request.post('/api/auth/register', {
        data: {
          displayName: 'Live Author',
          username: author,
          email: `${author}@pulse.test`,
          password: PASSWORD,
        },
      })
    ).status(),
  ).toBe(201);

  const reader = uniqueId(`r${project}`);
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Live Reader');
  await page.getByTestId('register-username').fill(reader);
  await page.getByTestId('register-email').fill(`${reader}@pulse.test`);
  await page.getByTestId('register-password').fill(PASSWORD);
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/home$/);
  // `page.request` comparte las cookies de la página: sigue a la autora con la sesión de quien lee.
  expect((await page.request.put(`/api/users/${author}/follow`)).status()).toBe(200);

  // Recarga con la conexión en vivo abierta (y esperada) antes de que la autora publique.
  const stream = page.waitForResponse((res) => res.url().endsWith('/api/events'));
  await page.reload();
  expect((await stream).status()).toBe(200);
  await openFollowing(page);
  await expect(page.getByTestId('timeline-empty')).toBeVisible();

  const first = `Live hello from @${author}`;
  expect((await request.post('/api/tweets', { data: { content: first } })).status()).toBe(201);

  const button = page.getByTestId('new-posts-button');
  await expect(button).toHaveText('Show 1 post');
  await expect(page.getByRole('status')).toHaveText('1 new post');
  await button.click();
  await expect(page.getByTestId('tweet-card').first()).toContainText(first);
  await expect(button).toBeHidden();

  // En "For you" el botón no aparece: la pestaña "Following" cuenta los posts nuevos.
  await page.getByTestId('tab-for-you').click();
  await expect(page.getByTestId('tab-for-you')).toHaveAttribute('aria-selected', 'true');
  expect(
    (await request.post('/api/tweets', { data: { content: `Second from @${author}` } })).status(),
  ).toBe(201);
  await expect(page.getByTestId('tab-following-count')).toHaveText('1');
  await expect(button).toBeHidden();
});
