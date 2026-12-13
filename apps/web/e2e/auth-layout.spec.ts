import { expect, test } from '@playwright/test';

/** Desde lg el formulario de acceso queda centrado en su columna, no en la esquina superior. */
for (const path of ['/login', '/register']) {
  test(`desktop: el formulario de ${path} está centrado en el espacio libre`, async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop', 'la columna del formulario existe desde lg');
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    const { area, form } = await page.evaluate(() => {
      const column = document.querySelector('main > div:nth-child(2)');
      const content = column?.firstElementChild;
      if (!column || !content) throw new Error('sin columna del formulario');
      const a = column.getBoundingClientRect();
      const f = content.getBoundingClientRect();
      return {
        area: { left: a.left, right: a.right, top: a.top, bottom: a.bottom },
        form: { left: f.left, right: f.right, top: f.top, bottom: f.bottom },
      };
    });

    // Mismo espacio a los costados y arriba y abajo. Si el formulario no entra en la pantalla con
    // sus márgenes (registro), la columna crece y sigue centrado en ella.
    expect(
      Math.abs(form.left - area.left - (area.right - form.right)),
      JSON.stringify({ area, form }),
    ).toBeLessThanOrEqual(1);
    expect(
      Math.abs(form.top - area.top - (area.bottom - form.bottom)),
      JSON.stringify({ area, form }),
    ).toBeLessThanOrEqual(1);
  });
}
