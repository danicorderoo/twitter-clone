import { expect, test } from '@playwright/test';

/** Username único aunque corran copias en paralelo (mismo milisegundo): sufijo al azar. */
const uniqueId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 15);

const PASSWORD = 'correct-horse-42';

test('otra cuenta sigue, da like y responde → el contador sube en vivo → la página las muestra y lo deja en 0', async ({
  page,
  playwright,
  baseURL,
}, testInfo) => {
  const project = testInfo.project.name[0];
  const me = uniqueId(`m${project}`);
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Notified Person');
  await page.getByTestId('register-username').fill(me);
  await page.getByTestId('register-email').fill(`${me}@pulse.test`);
  await page.getByTestId('register-password').fill(PASSWORD);
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/home$/);
  const created = await page.request.post('/api/tweets', { data: { content: 'Notify me please' } });
  const postId = ((await created.json()) as { id: string }).id;

  // La otra cuenta, con su propia sesión (otro contexto de requests).
  const other = await playwright.request.newContext({ baseURL });
  const fan = uniqueId(`f${project}`);
  expect(
    (
      await other.post('/api/auth/register', {
        data: {
          displayName: 'Big Fan',
          username: fan,
          email: `${fan}@pulse.test`,
          password: PASSWORD,
        },
      })
    ).status(),
  ).toBe(201);
  const bell = page.getByTestId('nav-notifications');
  await expect(bell).toHaveAccessibleName('Notifications');

  await other.put(`/api/users/${me}/follow`);
  await other.put(`/api/tweets/${postId}/like`);
  await other.post('/api/tweets', { data: { content: 'Love this', replyToId: postId } });

  // Sin recargar: el número llega por el stream en vivo.
  await expect(bell).toHaveAccessibleName('Notifications, 3 unread');
  await expect(bell.getByTestId('nav-badge')).toHaveText('3');

  await bell.click();
  await expect(page).toHaveURL(/\/notifications$/);
  const rows = page.getByTestId('notification');
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText('Big Fan replied to your post');
  await expect(rows.nth(1)).toContainText('Big Fan liked your post');
  await expect(rows.nth(2)).toContainText('Big Fan followed you');
  await expect(rows.nth(0)).toHaveAttribute('data-unread', 'true');
  await expect(bell).toHaveAccessibleName('Notifications');
  await expect(bell.getByTestId('nav-badge')).toHaveCount(0);

  // Tocar el like lleva a mi post.
  await rows.nth(1).click();
  await expect(page).toHaveURL(new RegExp(`/${me}/status/${postId}$`));
  await other.dispose();
});
