import { expect, test } from '@playwright/test';

/** Username único aunque corran copias en paralelo (mismo milisegundo): sufijo al azar. */
const uniqueId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 15);

const PASSWORD = 'correct-horse-42';

test('responder desde el modal (suma 1) → responder desde la página (aparece al final) → borrar una respuesta (resta 1)', async ({
  page,
  request,
}, testInfo) => {
  const project = testInfo.project.name[0];
  const author = uniqueId(`p${project}`);
  expect(
    (
      await request.post('/api/auth/register', {
        data: {
          displayName: 'Reply Author',
          username: author,
          email: `${author}@pulse.test`,
          password: PASSWORD,
        },
      })
    ).status(),
  ).toBe(201);
  const created = await request.post('/api/tweets', {
    data: { content: `Ask me anything, from @${author}` },
  });
  const postId = ((await created.json()) as { id: string }).id;

  const reader = uniqueId(`q${project}`);
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Reply Reader');
  await page.getByTestId('register-username').fill(reader);
  await page.getByTestId('register-email').fill(`${reader}@pulse.test`);
  await page.getByTestId('register-password').fill(PASSWORD);
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/home$/);

  // Desde la tarjeta del perfil: el modal muestra a quién se responde.
  await page.goto(`/${author}`);
  const card = page.getByTestId('tweet-card');
  await card.getByTestId('reply-button').click();
  const dialog = page.getByTestId('compose-dialog');
  await expect(dialog.getByTestId('reply-parent')).toContainText(`Ask me anything`);
  await expect(dialog).toContainText(`Replying to @${author}`);
  await dialog.getByTestId('tweet-composer-input').fill('First from the modal');
  await dialog.getByTestId('tweet-composer-submit').click();
  await expect(dialog).toBeHidden();
  await expect(card.getByTestId('reply-button')).toHaveAccessibleName('Reply, 1 reply');
  // La respuesta no entra al perfil: se lee en su conversación.
  await expect(page.getByTestId('tweet-card')).toHaveCount(1);

  // En la página del post: la respuesta del modal ya está, y el compositor de la página agrega otra al final.
  await page.goto(`/${author}/status/${postId}`);
  const detail = page.getByTestId('post-detail');
  const replies = page.getByRole('feed', { name: 'Replies' });
  await expect(replies.getByTestId('tweet-card')).toHaveCount(1);
  const composer = page.getByTestId('post-reply-composer');
  await composer.getByTestId('tweet-composer-input').fill('Second from the page');
  await composer.getByTestId('tweet-composer-submit').click();
  await expect(replies.getByTestId('tweet-card').last()).toContainText('Second from the page');
  await expect(detail.getByTestId('reply-button')).toHaveAccessibleName('Reply, 2 replies');

  // Borrar una respuesta propia la saca de la lista y resta 1 (también después de recargar).
  const first = replies.getByTestId('tweet-card').filter({ hasText: 'First from the modal' });
  await first.getByTestId('tweet-delete-button').click();
  await first.getByTestId('tweet-delete-confirm').click();
  await expect(replies.getByTestId('tweet-card')).toHaveCount(1);
  await expect(detail.getByTestId('reply-button')).toHaveAccessibleName('Reply, 1 reply');
  await page.reload();
  await expect(page.getByTestId('post-detail').getByTestId('reply-button')).toHaveAccessibleName(
    'Reply, 1 reply',
  );
});
