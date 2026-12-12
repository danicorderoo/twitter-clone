import { vi } from 'vitest';

/**
 * Router de Next simulado. Uso en un test:
 *   vi.mock('next/navigation', () => mockNavigation());
 *   ... expect(router.replace).toHaveBeenCalledWith('/home');
 */
export const router = {
  replace: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
};

export function mockNavigation() {
  return {
    useRouter: () => router,
    usePathname: () => '/',
    useSearchParams: () => new URLSearchParams(),
  };
}
