import { expect, test } from '@playwright/test';

// Con barras de scroll visibles, como un navegador real: Chromium headless las oculta pero igual
// reserva su lugar (`scrollbar-gutter: stable`), y el área visible que informa no coincide.
test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } });

test('desde sm el modal "New post" queda centrado a lo ancho y cerca de arriba; en mobile ocupa toda', async ({
  page,
}, testInfo) => {
  const id =
    `c${testInfo.project.name[0]}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.slice(
      0,
      15,
    );
  const register = await page.request.post('/api/auth/register', {
    data: {
      displayName: 'Modal',
      username: id,
      email: `${id}@pulse.test`,
      password: 'correct-horse-42',
    },
  });
  expect(register.status()).toBe(201);
  await page.goto('/home');

  await page.getByTestId('compose-button').click();
  const dialog = page.getByRole('dialog', { name: 'New post' });
  await expect(dialog.getByTestId('tweet-composer-input')).toBeFocused();
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();
  if (!box || !viewport) throw new Error('sin medidas');

  if (testInfo.project.name === 'mobile') {
    expect(box).toMatchObject({ x: 0, y: 0, width: viewport.width, height: viewport.height });
    return;
  }
  // El mismo margen a izquierda y derecha (±1 px por redondeo). Se mide
  // contra el área visible de la página: sin el lugar reservado para la barra de scroll.
  const area = await page.evaluate(() => {
    // El mismo rectángulo en el que se ubica el modal: un fijo con `inset: 0` (sin el lugar
    // reservado para la barra de scroll). `clientWidth` no es confiable para esto en Chromium.
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;inset:0;pointer-events:none';
    document.body.append(probe);
    const { width, height } = probe.getBoundingClientRect();
    probe.remove();
    return { width, height };
  });
  const left = box.x;
  const right = area.width - (box.x + box.width);
  const top = box.y;
  const bottom = area.height - (box.y + box.height);
  expect(Math.abs(left - right), JSON.stringify({ left, right, area })).toBeLessThanOrEqual(1);
  // Más arriba que el medio: a un 12 % del alto desde arriba.
  expect(Math.abs(top - area.height * 0.12)).toBeLessThanOrEqual(1);
  expect(top).toBeLessThan(bottom);
  expect(left).toBeGreaterThan(0);
  expect(top).toBeGreaterThan(0);
});
