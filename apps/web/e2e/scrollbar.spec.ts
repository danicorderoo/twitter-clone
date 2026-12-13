import { expect, test } from '@playwright/test';
import { openFollowing } from './home';

// Chromium headless oculta las barras de scroll (`--hide-scrollbars`): acá se muestran, para ver
// el lugar que ocupan en desktop como en un navegador real.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test('cambiar de pestaña no mueve la columna aunque aparezca o desaparezca la barra de scroll', async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== 'desktop',
    'la barra de scroll que ocupa lugar es de desktop',
  );
  const register = async (prefix: string) => {
    const id = `${prefix}${Date.now().toString(36)}`.slice(0, 15);
    const res = await page.request.post('/api/auth/register', {
      data: {
        displayName: 'Gutter',
        username: id,
        email: `${id}@pulse.test`,
        password: 'correct-horse-42',
      },
    });
    expect(res.status()).toBe(201);
  };
  // Una cuenta publica lo suficiente para que "For you" sea más alta que la pantalla...
  await register('ga');
  for (let n = 0; n < 12; n += 1) {
    const res = await page.request.post('/api/tweets', { data: { content: `Gutter post ${n}` } });
    expect(res.status()).toBe(201);
  }
  // ...y otra, que no sigue a nadie, tiene un "Following" corto.
  expect((await page.request.post('/api/auth/logout')).ok()).toBe(true);
  await register('gb');

  await page.goto('/home');
  const tablist = page.getByRole('tablist', { name: 'Home feeds' });
  await expect(page.getByRole('feed', { name: 'For you' })).toBeVisible();
  const scrolls = await page.evaluate(
    () => document.documentElement.scrollHeight > window.innerHeight,
  );
  expect(scrolls).toBe(true);
  const withScroll = await tablist.boundingBox();

  await openFollowing(page);
  await expect(page.getByTestId('timeline-empty')).toBeVisible();
  const withoutScroll = await tablist.boundingBox();

  expect(withoutScroll?.x).toBe(withScroll?.x);
  expect(withoutScroll?.width).toBe(withScroll?.width);
});
