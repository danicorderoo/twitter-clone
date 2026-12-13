import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CurrentUser } from '@/features/auth/useCurrentUser';
import { renderWithProviders } from '@/test/render';
import { router } from '@/test/router';
import { server } from '@/test/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { FakeEventSource, stubEventSource } from '@/test/event-source';
import { LiveEventsProvider } from '../live/LiveEventsProvider';
import { AppNav } from './AppNav';

const nav = vi.hoisted(() => ({ pathname: '/home', usePathname: vi.fn() }));
vi.mock('next/navigation', async () => ({
  ...(await import('@/test/router')).mockNavigation(),
  usePathname: nav.usePathname,
}));

const me: CurrentUser = {
  avatarUrl: null,
  id: '6f1c0e4a-1111-4222-8333-944445555666',
  email: 'ana@pulse.test',
  username: 'ana',
  displayName: 'Ana Bello',
  bio: '',
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
  createdAt: '2026-12-01T12:00:00.000Z',
};

describe('AppNav', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    nav.usePathname.mockImplementation(() => nav.pathname);
    server.use(http.get('/api/auth/me', () => HttpResponse.json(me)));
  });

  it('enlaza Home, Search y el perfil propio, con nombres accesibles', async () => {
    nav.pathname = '/home';

    renderWithProviders(<AppNav />);

    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('href', '/home');
    expect(screen.getByRole('link', { name: 'Search' })).toHaveAttribute('href', '/search');
    expect(await screen.findByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/ana');
    expect(screen.getByRole('button', { name: 'New post' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
  });

  it.each([
    ['/home', 'Home'],
    ['/search', 'Search'],
    ['/ana', 'Profile'],
    ['/ana/followers', 'Profile'],
  ])('en %s marca "%s" como la página actual y solo esa', async (pathname, current) => {
    nav.pathname = pathname;

    renderWithProviders(<AppNav />);

    await screen.findByRole('link', { name: 'Profile' });
    const marked = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page');
    expect(marked.map((link) => link.textContent)).toEqual([current]);
  });

  it('el perfil de otra cuenta no marca "Profile"', async () => {
    nav.pathname = '/beto';

    renderWithProviders(<AppNav />);

    expect(await screen.findByRole('link', { name: 'Profile' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('mientras carga la sesión, "Profile" ocupa su lugar sin ser un enlace', () => {
    server.use(
      http.get('/api/auth/me', async () => {
        await delay('infinite');
        return HttpResponse.json(me);
      }),
    );

    renderWithProviders(<AppNav />);

    expect(screen.queryByRole('link', { name: 'Profile' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('list')).getByText('Profile')).toBeInTheDocument();
  });

  it('en el servidor se renderiza completa sin leer la URL (no bloquea el prerender)', () => {
    const html = renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <AppNav />
      </QueryClientProvider>,
    );

    expect(nav.usePathname).not.toHaveBeenCalled();
    for (const id of ['nav-home', 'nav-search', 'compose-button', 'nav-logout-button']) {
      expect(html).toContain(`data-testid="${id}"`);
    }
    expect(html).not.toContain('aria-current');
  });

  it('"Log out" cierra la sesión y vuelve al login', async () => {
    const logout = vi.fn(() => new HttpResponse(null, { status: 204 }));
    server.use(http.post('/api/auth/logout', logout));
    const { user } = renderWithProviders(<AppNav />);

    await user.click(screen.getByTestId('nav-logout-button'));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(logout).toHaveBeenCalledOnce();
  });

  describe('Notifications', () => {
    const unread = (count: number) =>
      server.use(http.get('/api/notifications/unread-count', () => HttpResponse.json({ count })));

    it('enlaza la página y, sin no leídas, no muestra número', async () => {
      nav.pathname = '/notifications';

      renderWithProviders(<AppNav />);

      const link = screen.getByTestId('nav-notifications');
      expect(link).toHaveAttribute('href', '/notifications');
      expect(link).toHaveAttribute('aria-current', 'page');
      await waitFor(() => expect(link).toHaveAccessibleName('Notifications'));
      expect(within(link).queryByTestId('nav-badge')).not.toBeInTheDocument();
    });

    it.each([
      [3, '3', 'Notifications, 3 unread'],
      [1, '1', 'Notifications, 1 unread'],
      [10, '9+', 'Notifications, 10 unread'],
    ])('con %i no leídas muestra "%s" y lo anuncia', async (count, shown, name) => {
      unread(count);

      renderWithProviders(<AppNav />);

      const link = screen.getByTestId('nav-notifications');
      expect(await within(link).findByTestId('nav-badge')).toHaveTextContent(shown);
      expect(link).toHaveAccessibleName(name);
    });

    it('un evento en vivo vuelve a pedir el contador sin recargar', async () => {
      stubEventSource();
      let count = 0;
      server.use(http.get('/api/notifications/unread-count', () => HttpResponse.json({ count })));
      renderWithProviders(
        <LiveEventsProvider>
          <AppNav />
        </LiveEventsProvider>,
      );
      const link = screen.getByTestId('nav-notifications');
      await waitFor(() => expect(link).toHaveAccessibleName('Notifications'));

      count = 2;
      FakeEventSource.current().emit('notification', {});

      await waitFor(() => expect(link).toHaveAccessibleName('Notifications, 2 unread'));
      vi.unstubAllGlobals();
    });
  });
});
