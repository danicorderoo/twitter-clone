import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { router } from '@/test/router';
import { server } from '@/test/server';
import { LogoutButton } from './LogoutButton';

vi.mock('next/navigation', async () => (await import('@/test/router')).mockNavigation());

describe('LogoutButton', () => {
  beforeEach(() => vi.clearAllMocks());

  it('cierra la sesión, limpia la caché y va a /login', async () => {
    const logout = vi.fn(() => new HttpResponse(null, { status: 204 }));
    server.use(http.post('/api/auth/logout', logout));
    const { user, queryClient } = renderWithProviders(<LogoutButton />);
    queryClient.setQueryData(['me'], { username: 'ana' });

    await user.click(screen.getByTestId('logout-button'));

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
    expect(logout).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(['me'])).toBeUndefined();
  });

  it('si la sesión ya había vencido (401) igual va a /login', async () => {
    server.use(
      http.post('/api/auth/logout', () =>
        HttpResponse.json({ statusCode: 401, code: 'UNAUTHORIZED', message: '…' }, { status: 401 }),
      ),
    );
    const { user } = renderWithProviders(<LogoutButton />);

    await user.click(screen.getByTestId('logout-button'));

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalledWith('/login'));
  });
});
