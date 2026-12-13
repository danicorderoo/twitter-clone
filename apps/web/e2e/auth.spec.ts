import { expect, type Page, test } from '@playwright/test';

/**
 * Flujo de auth contra la app real (web + API + Postgres). Usuario único por corrida y por proyecto
 * (mobile y desktop corren en paralelo). Un solo login por proyecto: el límite es 5/min por IP.
 */
function uniqueUser(project: string) {
  const id = `${project[0]}${Date.now().toString(36)}`.slice(0, 15);
  return {
    username: id,
    email: `${id}@pulse.test`,
    displayName: 'E2E User',
    password: 'correct-horse-42',
  };
}

async function expectHome(page: Page) {
  await expect(page).toHaveURL(/\/home$/);
  await expect(page.getByRole('heading', { name: 'Home', level: 1 })).toBeVisible();
}

/** Cerrar sesión: en la barra lateral desde `sm:`; en mobile (sin barra lateral), desde el perfil propio. */
async function logOut(page: Page, project: string) {
  if (project === 'mobile') {
    await page.getByTestId('nav-profile').click();
    await expect(page.getByTestId('profile-header')).toBeVisible();
    await page.getByTestId('logout-button').click();
  } else {
    await page.getByTestId('nav-logout-button').click();
  }
}

test.describe('Autenticación', () => {
  test('sin sesión, las rutas privadas llevan al login', async ({ page }) => {
    await page.goto('/home');

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Log in to Pulse' })).toBeVisible();
  });

  test('registro → home → logout → login → home', async ({ page }, testInfo) => {
    const user = uniqueUser(testInfo.project.name);

    await page.goto('/login');
    await page.getByTestId('go-to-register').click();
    await expect(page).toHaveURL(/\/register$/);

    await page.getByTestId('register-display-name').fill(user.displayName);
    await page.getByTestId('register-username').fill(user.username);
    await page.getByTestId('register-email').fill(user.email);
    await page.getByTestId('register-password').fill(user.password);
    await page.getByTestId('register-submit').click();
    await expectHome(page);

    // Con sesión, /login vuelve a /home.
    await page.goto('/login');
    await expectHome(page);

    await logOut(page, testInfo.project.name);
    await expect(page).toHaveURL(/\/login$/);
    expect((await page.context().cookies()).some((c) => c.name === 'sid')).toBe(false);

    await page.getByTestId('login-email').fill(user.email);
    await page.getByTestId('login-password').fill(user.password);
    await page.getByTestId('login-submit').click();
    await expectHome(page);
  });

  test('registrarse con un username tomado muestra el error junto al campo', async ({
    page,
  }, testInfo) => {
    const user = uniqueUser(`${testInfo.project.name}t`);
    const res = await page.request.post('/api/auth/register', { data: user });
    expect(res.status()).toBe(201);
    await page.context().clearCookies();

    await page.goto('/register');
    await page.getByTestId('register-display-name').fill('Someone Else');
    await page.getByTestId('register-username').fill(user.username.toUpperCase());
    await page.getByTestId('register-email').fill(`other.${user.email}`);
    await page.getByTestId('register-password').fill(user.password);
    await page.getByTestId('register-submit').click();

    await expect(page.getByTestId('register-username-error')).toHaveText('That username is taken.');
    await expect(page).toHaveURL(/\/register$/);
  });
});
