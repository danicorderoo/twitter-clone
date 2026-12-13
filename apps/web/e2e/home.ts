import { expect, type Page } from '@playwright/test';

/**
 * Elige la pestaña "Following" de `/home`. Espera a que la página hidrate (el esqueleto del
 * servidor, `home-feed-loading`, se va recién ahí): un clic antes se pierde y queda "For you".
 */
export async function openFollowing(page: Page) {
  await expect(page.getByTestId('home-feed-loading')).toHaveCount(0);
  const tab = page.getByTestId('tab-following');
  await tab.click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
}
