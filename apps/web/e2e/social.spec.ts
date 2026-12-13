import { expect, test, type Page } from '@playwright/test';
import { openFollowing } from './home';

/** Username único aunque corran copias en paralelo (mismo milisegundo): sufijo al azar. */
const uniqueId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 15);

const PASSWORD = 'correct-horse-42';

async function registerInUi(page: Page, username: string) {
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Social Tester');
  await page.getByTestId('register-username').fill(username);
  await page.getByTestId('register-email').fill(`${username}@pulse.test`);
  await page.getByTestId('register-password').fill(PASSWORD);
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/home$/);
  // "For you" abre por defecto: el timeline propio está en "Following".
  await openFollowing(page);
  await expect(page.getByTestId('timeline-empty')).toBeVisible();
}

test('buscar → seguir → su post aparece en el timeline → like → persiste → seguidores → dejar de seguir', async ({
  page,
  request,
}, testInfo) => {
  const project = testInfo.project.name[0];
  // La autora se crea por la API, con su propia sesión (el `request` no comparte cookies con la página).
  const author = uniqueId(`a${project}`);
  const created = await request.post('/api/auth/register', {
    data: {
      displayName: 'Followed Author',
      username: author,
      email: `${author}@pulse.test`,
      password: PASSWORD,
    },
  });
  expect(created.status()).toBe(201);
  const postText = `Hello from @${author}`;
  expect((await request.post('/api/tweets', { data: { content: postText } })).status()).toBe(201);

  const reader = uniqueId(`r${project}`);
  await registerInUi(page, reader);

  // Buscar y seguir desde los resultados.
  await page.goto('/search');
  await page.getByTestId('search-input').fill(author);
  const result = page.getByTestId('search-result').filter({ hasText: `@${author}` });
  await expect(result).toHaveCount(1);
  const followed = page.waitForResponse(
    (res) => res.request().method() === 'PUT' && res.url().endsWith(`/api/users/${author}/follow`),
  );
  await result.getByTestId('follow-button').click();
  await expect(result.getByTestId('follow-button')).toHaveAttribute('aria-pressed', 'true');
  expect((await followed).ok()).toBe(true);

  // El timeline ahora trae su post; like optimista y confirmado por la API.
  await page.goto('/home');
  const card = page.getByTestId('tweet-card').filter({ hasText: postText });
  await expect(card).toHaveCount(1);
  const liked = page.waitForResponse(
    (res) => res.request().method() === 'PUT' && /\/api\/tweets\/[^/]+\/like$/.test(res.url()),
  );
  await card.getByTestId('like-button').click();
  await expect(card.getByTestId('like-button')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByTestId('like-count')).toHaveText('1');
  expect((await liked).ok()).toBe(true);

  // Persiste tras recargar.
  await page.reload();
  await expect(card.getByTestId('like-button')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByTestId('like-count')).toHaveText('1');

  // En el perfil de la autora: 1 seguidor, y en la lista aparece quien la sigue.
  await page.goto(`/${author}`);
  await expect(page.getByTestId('profile-header')).toContainText(`@${author}`);
  await expect(page.getByTestId('followers-link')).toContainText('1');
  await page.getByTestId('followers-link').click();
  await expect(page).toHaveURL(new RegExp(`/${author}/followers$`));
  // En desktop la columna derecha ("Who to follow") también tiene filas: se mira la lista.
  const main = page.getByTestId('app-shell-main');
  await expect(main.getByTestId('user-row')).toHaveCount(1);
  await expect(main.getByTestId('user-row')).toContainText(`@${reader}`);

  // Dejar de seguir desde el perfil: su post sale del timeline.
  await page.goto(`/${author}`);
  const unfollowed = page.waitForResponse(
    (res) =>
      res.request().method() === 'DELETE' && res.url().endsWith(`/api/users/${author}/follow`),
  );
  const profileFollow = main.getByTestId('follow-button');
  await profileFollow.click();
  await expect(profileFollow).toHaveAttribute('aria-pressed', 'false');
  expect((await unfollowed).ok()).toBe(true);
  await page.goto('/home');
  await expect(page.getByTestId('timeline-empty')).toBeVisible();
});
