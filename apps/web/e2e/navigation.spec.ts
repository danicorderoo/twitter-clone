import { expect, type Page, test } from '@playwright/test';

/** Usuario nuevo por proyecto y corrida: el registro deja la sesión iniciada. */
async function registerAndGoHome(page: Page, project: string) {
  const id = `n${project[0]}${Date.now().toString(36)}`.slice(0, 15);
  await page.goto('/register');
  await page.getByTestId('register-display-name').fill('Nav Tester');
  await page.getByTestId('register-username').fill(id);
  await page.getByTestId('register-email').fill(`${id}@pulse.test`);
  await page.getByTestId('register-password').fill('correct-horse-42');
  await page.getByTestId('register-submit').click();
  await expect(page).toHaveURL(/\/home$/);
  return id;
}

/** Texto solo para lectores de pantalla (`sr-only`): Playwright lo cuenta como visible, mide 1 px. */
async function expectVisuallyHidden(page: Page, testId: string, text: string) {
  const box = await page.getByTestId(testId).getByText(text, { exact: true }).boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(1);
}

/** Alto real en px de un elemento visible. */
async function heightOf(page: Page, testId: string) {
  const box = await page.getByTestId(testId).boundingBox();
  return box?.height ?? 0;
}

test.describe('Navegación responsive', () => {
  test('mobile: barra inferior fija, áreas táctiles de 44 px y botón flotante para publicar', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'solo en el viewport mobile');
    const username = await registerAndGoHome(page, testInfo.project.name);

    // Barra inferior: pegada al borde de abajo, íconos sin texto visible, sin barra lateral.
    const nav = page.getByRole('navigation', { name: 'Primary' });
    const navBox = await nav.boundingBox();
    const viewport = page.viewportSize();
    expect(navBox && viewport && Math.round(navBox.y + navBox.height)).toBe(viewport?.height);
    await expectVisuallyHidden(page, 'nav-home', 'Home');
    await expect(page.getByTestId('nav-logout-button')).toBeHidden();
    await expect(page.getByRole('complementary')).toBeHidden();
    for (const id of ['nav-home', 'nav-search', 'nav-notifications', 'nav-profile', 'compose-button']) {
      expect(await heightOf(page, id)).toBeGreaterThanOrEqual(44);
    }

    // Botón flotante → modal → el post aparece primero en el timeline.
    await page.getByTestId('compose-button').click();
    const dialog = page.getByRole('dialog', { name: 'New post' });
    await expect(dialog).toBeVisible();
    await dialog.getByTestId('tweet-composer-input').fill('Posted from the floating button');
    await dialog.getByTestId('tweet-composer-submit').click();
    await expect(dialog).toBeHidden();
    await expect(page.getByTestId('tweet-card').first()).toContainText(
      'Posted from the floating button',
    );

    // La barra lleva a cada sección y marca la actual.
    await page.getByTestId('nav-search').click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByTestId('nav-search')).toHaveAttribute('aria-current', 'page');
    await page.getByTestId('nav-profile').click();
    await expect(page).toHaveURL(new RegExp(`/${username}$`));
    await expect(page.getByTestId('nav-profile')).toHaveAttribute('aria-current', 'page');
  });

  test('desktop: barra lateral con texto y búsqueda en la columna derecha', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'solo en el viewport desktop');
    await registerAndGoHome(page, testInfo.project.name);

    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav.getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByText('Search', { exact: true })).toBeVisible();
    await expect(nav.getByText('Log out', { exact: true })).toBeVisible();
    await expect(page.getByTestId('compose-button')).toHaveText('Post');

    // Columna central de 600 px entre la navegación y la columna derecha.
    const main = await page.getByTestId('app-shell-main').boundingBox();
    expect(main?.width).toBe(600);

    const search = page.getByTestId('aside-search-input');
    await expect(search).toBeVisible();
    await search.fill('nav tester');
    await search.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=nav(%20|\+)tester$/);
    await expect(page.getByTestId('search-input')).toHaveValue('nav tester');
    await expect(page.getByTestId('aside-search-input')).toHaveCount(0);
  });

  test('tablet: barra lateral solo de íconos, sin columna derecha', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'un solo proyecto basta para este ancho');
    await page.setViewportSize({ width: 768, height: 1024 });
    await registerAndGoHome(page, testInfo.project.name);

    const nav = page.getByRole('navigation', { name: 'Primary' });
    const navBox = await nav.boundingBox();
    expect(navBox?.width).toBe(88);
    expect(navBox?.height).toBe(1024);
    await expectVisuallyHidden(page, 'nav-home', 'Home');
    await expect(page.getByTestId('nav-logout-button')).toBeVisible();
    await expect(page.getByRole('complementary')).toBeHidden();
  });
});
