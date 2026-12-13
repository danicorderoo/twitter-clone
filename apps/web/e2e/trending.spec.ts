import { expect, type Page, test } from '@playwright/test';

/** Cuenta nueva con un post propio que tiene un like de hoy: así siempre hay posts virales. */
async function accountWithViralPost(page: Page, project: string) {
  const id = `v${project[0]}${Date.now().toString(36)}`.slice(0, 15);
  const register = await page.request.post('/api/auth/register', {
    data: {
      displayName: 'Trend Setter',
      username: id,
      email: `${id}@pulse.test`,
      password: 'correct-horse-42',
    },
  });
  expect(register.status()).toBe(201);
  const created = await page.request.post('/api/tweets', {
    data: { content: `Trending check ${id}` },
  });
  expect(created.status()).toBe(201);
  const { id: tweetId } = (await created.json()) as { id: string };
  expect((await page.request.put(`/api/tweets/${tweetId}/like`)).ok()).toBe(true);
}

test('desktop: el recuadro "Trending on Pulse" lleva a la página del post', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'la columna derecha existe desde lg');
  await accountWithViralPost(page, testInfo.project.name);

  await page.goto('/home');
  const box = page.getByRole('complementary').getByRole('region', { name: 'Trending on Pulse' });
  const first = box.getByTestId('trending-post').first();
  await expect(first).toContainText(/\d+ likes? today/);
  const href = await first.getAttribute('href');
  expect(href).toMatch(/^\/[a-z0-9_]+\/status\/[0-9a-f-]{36}$/);

  await first.click();

  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.getByTestId('post-detail')).toBeVisible();
});

test('mobile: /search sin escribir muestra los posts virales, y al buscar se reemplazan', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile', 'en mobile no hay columna derecha');
  await accountWithViralPost(page, testInfo.project.name);

  await page.goto('/search');
  const trending = page.getByRole('region', { name: 'Trending on Pulse' });
  await expect(trending.getByTestId('trending-post').first()).toBeVisible();

  await page.getByTestId('search-input').fill('trend');
  await expect(trending).toBeHidden();
});
