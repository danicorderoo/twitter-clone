import { expect, test } from '@playwright/test';

/** Username único aunque corran copias en paralelo (mismo milisegundo): sufijo al azar. */
const uniqueId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 15);

const PASSWORD = 'correct-horse-42';

test('abrir un post desde el perfil → su página con respuestas → abrir una respuesta (con su ancestro) → URL corregida → 404', async ({
  page,
  request,
}, testInfo) => {
  const project = testInfo.project.name[0];
  // La autora y su conversación se crean por la API, con su propia sesión.
  const author = uniqueId(`t${project}`);
  expect(
    (
      await request.post('/api/auth/register', {
        data: {
          displayName: 'Thread Author',
          username: author,
          email: `${author}@pulse.test`,
          password: PASSWORD,
        },
      })
    ).status(),
  ).toBe(201);
  const root = await request.post('/api/tweets', {
    data: { content: `Root post by @${author}` },
  });
  const rootId = ((await root.json()) as { id: string }).id;
  const reply = await request.post('/api/tweets', {
    data: { content: 'First reply in the thread', replyToId: rootId },
  });
  const replyId = ((await reply.json()) as { id: string }).id;

  const reader = uniqueId(`v${project}`);
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Thread Reader');
  await page.getByTestId('register-username').fill(reader);
  await page.getByTestId('register-email').fill(`${reader}@pulse.test`);
  await page.getByTestId('register-password').fill(PASSWORD);
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/home$/);

  // Con cacheComponents, Next deja montada (oculta) la página anterior al navegar a otro post de la
  // misma ruta: se mira solo lo visible.
  const shown = (testId: string) => page.getByTestId(testId).filter({ visible: true });

  // El perfil muestra solo el post raíz; tocar su texto abre la página del post.
  await page.goto(`/${author}`);
  const cards = page.getByTestId('tweet-card');
  await expect(cards).toHaveCount(1);
  await cards.first().getByText(`Root post by @${author}`).click();
  await expect(page).toHaveURL(new RegExp(`/${author}/status/${rootId}$`));
  await expect(shown('post-detail')).toContainText(`Root post by @${author}`);
  const replies = page.getByRole('feed', { name: 'Replies' }).filter({ visible: true });
  await expect(replies.getByTestId('tweet-card')).toHaveCount(1);

  // La hora de la respuesta es el link a su página, con el post raíz arriba como ancestro.
  await replies.getByTestId('tweet-permalink').click();
  await expect(page).toHaveURL(new RegExp(`/${author}/status/${replyId}$`));
  await expect(shown('post-detail')).toContainText('First reply in the thread');
  await expect(shown('post-ancestors')).toContainText(`Root post by @${author}`);
  await expect(shown('replies-empty')).toContainText('No replies yet');

  // Un username que no es el del autor se corrige sin recargar.
  await page.goto(`/${reader}/status/${rootId}`);
  await expect(page).toHaveURL(new RegExp(`/${author}/status/${rootId}$`));

  await page.goto(`/${author}/status/00000000-0000-4000-8000-000000000000`);
  await expect(shown('post-not-found')).toContainText("This post doesn't exist");
});
