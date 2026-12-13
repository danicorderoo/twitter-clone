import { act, screen, waitFor } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CurrentUser } from '@/features/auth/useCurrentUser';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import type { UserSummary } from './search-api';
import { SearchPage } from './SearchPage';

const url = vi.hoisted(() => ({ search: '' }));
vi.mock('next/navigation', async () => ({
  ...(await import('@/test/router')).mockNavigation(),
  useSearchParams: () => new URLSearchParams(url.search),
}));

// ─── Fixtures ───────────────────────────────────────────────────────────────

const me: CurrentUser = {
  avatarUrl: null,
  id: '6f1c0e4a-1111-4222-8333-944445555666',
  email: 'ana@pulse.test',
  username: 'ana',
  displayName: 'Ana Bello',
  bio: '',
  followerCount: 3,
  followingCount: 2,
  tweetCount: 1,
  createdAt: '2026-12-01T12:00:00.000Z',
};

const makeUser = (n: number, username = `user${n}`): UserSummary => ({
  avatarUrl: null,
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  username,
  displayName: `User ${n}`,
  bio: '',
  followedByMe: false,
  isMe: username === me.username,
});

/** Siempre inyectamos el usuario en sesión para que el FollowButton funcione. */
function setupSession() {
  server.use(http.get('/api/auth/me', () => HttpResponse.json(me)));
}

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('SearchPage', () => {
  beforeEach(() => {
    url.search = '';
  });

  it('con ?q= (búsqueda de la columna derecha) arranca con ese término y sus resultados', async () => {
    setupSession();
    url.search = '?q=beto';
    server.use(
      http.get('/api/users/search', ({ request }) =>
        HttpResponse.json({
          users: new URL(request.url).searchParams.get('q') === 'beto' ? [makeUser(1, 'beto')] : [],
          nextCursor: null,
        }),
      ),
    );

    renderWithProviders(<SearchPage />);

    expect(screen.getByTestId('search-input')).toHaveValue('beto');
    expect(await screen.findAllByTestId('search-result')).toHaveLength(1);
  });

  it('muestra el estado inicial sin resultados cuando el input está vacío', async () => {
    setupSession();

    renderWithProviders(<SearchPage />);

    expect(screen.getByTestId('search-input')).toBeInTheDocument();
    // Sin query activa no hay resultados ni esqueleto.
    expect(screen.queryByTestId('search-result')).not.toBeInTheDocument();
    expect(screen.queryByTestId('search-loading')).not.toBeInTheDocument();
    expect(screen.getByText(/search for people/i)).toBeInTheDocument();
  });

  it('muestra esqueletos de carga mientras la request está en curso', async () => {
    setupSession();
    server.use(
      http.get('/api/users/search', async () => {
        await delay(200);
        return HttpResponse.json({ users: [makeUser(1)], nextCursor: null });
      }),
    );

    const { user } = renderWithProviders(<SearchPage />);

    await user.type(screen.getByTestId('search-input'), 'user');

    // `useDeferredValue` tarda un tick en propagar; esperamos a que la query se active.
    await waitFor(() => expect(screen.getByTestId('search-loading')).toBeInTheDocument());
  });

  it('muestra los resultados tras el debounce', async () => {
    setupSession();
    server.use(
      http.get('/api/users/search', ({ request }) => {
        const q = new URL(request.url).searchParams.get('q');
        if (q === 'beto') {
          return HttpResponse.json({
            users: [makeUser(1, 'beto'), makeUser(2, 'betobis')],
            nextCursor: null,
          });
        }
        return HttpResponse.json({ users: [], nextCursor: null });
      }),
    );

    const { user } = renderWithProviders(<SearchPage />);

    await user.type(screen.getByTestId('search-input'), 'beto');

    expect(await screen.findAllByTestId('search-result')).toHaveLength(2);
    expect(screen.getByText('User 1')).toBeInTheDocument();
    expect(screen.getByText('User 2')).toBeInTheDocument();
  });

  it('muestra el estado vacío cuando la API no devuelve resultados', async () => {
    setupSession();
    server.use(
      http.get('/api/users/search', () => HttpResponse.json({ users: [], nextCursor: null })),
    );

    const { user } = renderWithProviders(<SearchPage />);

    await user.type(screen.getByTestId('search-input'), 'xyz');

    expect(await screen.findByTestId('search-empty')).toBeInTheDocument();
    expect(screen.queryByTestId('search-result')).not.toBeInTheDocument();
  });

  it('muestra el estado de error cuando la API falla', async () => {
    setupSession();
    server.use(
      http.get('/api/users/search', () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
          { status: 500 },
        ),
      ),
    );

    const { user } = renderWithProviders(<SearchPage />);

    await user.type(screen.getByTestId('search-input'), 'fail');

    expect(await screen.findByTestId('search-error')).toBeInTheDocument();
    expect(screen.queryByTestId('search-result')).not.toBeInTheDocument();
  });

  it('no dispara request extra cuando el input se vacía', async () => {
    setupSession();
    let calls = 0;
    server.use(
      http.get('/api/users/search', () => {
        calls += 1;
        return HttpResponse.json({ users: [], nextCursor: null });
      }),
    );

    const { user } = renderWithProviders(<SearchPage />);
    const input = screen.getByTestId('search-input');

    // Escribe algo → la query se dispara (1 llamada).
    await user.type(input, 'a');
    await waitFor(() => expect(calls).toBe(1));

    // Borra todo → no debe disparar otra llamada.
    await user.clear(input);

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });

    expect(calls).toBe(1);
  });

  it('incluye el botón de follow en cada resultado para cuentas ajenas', async () => {
    setupSession();
    server.use(
      http.get('/api/users/search', () =>
        HttpResponse.json({
          users: [makeUser(1, 'beto'), makeUser(2, me.username)],
          nextCursor: null,
        }),
      ),
    );

    const { user } = renderWithProviders(<SearchPage />);
    await user.type(screen.getByTestId('search-input'), 'e');

    // Dos filas: una ajena (beto) tiene botón; la propia (ana) no.
    await screen.findAllByTestId('search-result');
    // `FollowButton` oculta el botón cuando el usuario de sesión coincide con la fila,
    // pero solo tras resolver `/api/auth/me`. Esperamos a que se estabilice.
    await waitFor(() => expect(screen.getAllByTestId('follow-button')).toHaveLength(1));
  });

  it('sin escribir nada muestra los posts virales; al escribir se reemplazan por los resultados', async () => {
    setupSession();
    server.use(
      http.get('/api/tweets/trending', () =>
        HttpResponse.json({
          items: [
            {
              id: '00000000-0000-4000-8000-000000000099',
              content: 'Everyone is talking about this',
              createdAt: new Date().toISOString(),
              imageUrl: null,
              author: { id: me.id, username: 'beto', displayName: 'Beto', avatarUrl: null },
              likeCount: 12,
              likedByMe: false,
              isMine: false,
              recentLikes: 12,
            },
          ],
        }),
      ),
      http.get('/api/users/search', () =>
        HttpResponse.json({ users: [makeUser(1, 'beto')], nextCursor: null }),
      ),
    );
    const { user } = renderWithProviders(<SearchPage />);

    expect(await screen.findByRole('region', { name: 'Trending on Pulse' })).toHaveTextContent(
      'Everyone is talking about this',
    );

    await user.type(screen.getByTestId('search-input'), 'beto');

    expect(await screen.findByTestId('search-result')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Trending on Pulse' })).not.toBeInTheDocument();
  });
});
