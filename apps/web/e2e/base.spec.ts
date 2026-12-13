import { expect, test } from '@playwright/test';

test.describe('Web base', () => {
  test('sin sesión, la raíz lleva al login, sin desbordar horizontalmente', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Log in to Pulse', level: 1 })).toBeVisible();
    await expect(page).toHaveTitle('Log in / Pulse');

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    // Negativo es válido: el lugar reservado para la barra de scroll (`scrollbar-gutter: stable`)
    // deja el contenido más angosto que la ventana. Solo un valor positivo es desborde.
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('reenvía /api/* a la API desde el mismo origen', async ({ request }) => {
    const res = await request.get('/api/health');

    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok', db: 'ok' });
  });
});
