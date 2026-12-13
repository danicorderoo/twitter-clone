import { screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { router } from '@/test/router';
import { AsideSearch } from './AsideSearch';

const nav = vi.hoisted(() => ({ pathname: '/home' }));
vi.mock('next/navigation', async () => ({
  ...(await import('@/test/router')).mockNavigation(),
  usePathname: vi.fn(() => nav.pathname),
}));

describe('AsideSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    nav.pathname = '/home';
  });

  it('al enviar lleva a /search con el término codificado y sin espacios de más', async () => {
    const { user } = renderWithProviders(<AsideSearch />);

    await user.type(
      screen.getByRole('searchbox', { name: 'Search people' }),
      '  José & co {Enter}',
    );

    expect(router.push).toHaveBeenCalledWith('/search?q=Jos%C3%A9%20%26%20co');
  });

  it('con el campo vacío no navega', async () => {
    const { user } = renderWithProviders(<AsideSearch />);

    await user.type(await screen.findByTestId('aside-search-input'), '   {Enter}');

    expect(router.push).not.toHaveBeenCalled();
  });

  it('en la propia pantalla de búsqueda no se muestra', async () => {
    nav.pathname = '/search';

    renderWithProviders(<AsideSearch />);
    // Esperar a que el probe informe la URL antes de afirmar la ausencia.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  it('en el servidor no renderiza nada ni lee la URL', async () => {
    const { renderToString } = await import('react-dom/server');
    const usePathname = vi.mocked((await import('next/navigation')).usePathname);

    const html = renderToString(<AsideSearch />);

    expect(html).toBe('');
    expect(usePathname).not.toHaveBeenCalled();
  });
});
