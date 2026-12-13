import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { WhoToFollow } from './WhoToFollow';

type Summary = components['schemas']['UserSummaryResponse'];

const suggestion = (username: string, n: number): Summary => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  username,
  displayName: username.charAt(0).toUpperCase() + username.slice(1),
  bio: '',
  avatarUrl: null,
  followedByMe: false,
  isMe: false,
});

const three = [suggestion('carla', 1), suggestion('dani', 2), suggestion('eva', 3)];

/** Simula el viewport: el módulo solo existe en desktop (columna derecha desde `lg`). */
function viewport(desktop: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: desktop,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

describe('WhoToFollow', () => {
  let requests: URL[];

  beforeEach(() => {
    requests = [];
    viewport(true);
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json({ username: 'ana' })),
      http.get('/api/timeline', () => HttpResponse.json({ items: [], nextCursor: null })),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  function suggestionsReturn(...responses: (() => Response | Promise<Response>)[]) {
    let call = 0;
    server.use(
      http.get('/api/users/suggestions', ({ request }) => {
        requests.push(new URL(request.url));
        const respond = responses[Math.min(call, responses.length - 1)]!;
        call += 1;
        return respond();
      }),
    );
  }

  it('muestra un esqueleto y después hasta 3 cuentas con su botón Follow', async () => {
    suggestionsReturn(async () => {
      await delay(30);
      return HttpResponse.json({ users: three });
    });

    renderWithProviders(<WhoToFollow />);

    expect(screen.getByTestId('who-to-follow-loading')).toBeInTheDocument();
    const panel = await screen.findByRole('region', { name: 'Who to follow' });
    const rows = await within(panel).findAllByTestId('user-row');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('@carla');
    expect(within(rows[0]!).getByTestId('follow-button')).toHaveTextContent('Follow');
    expect(screen.queryByTestId('who-to-follow-loading')).not.toBeInTheDocument();
    expect(requests[0]?.searchParams.get('limit')).toBe('3');
  });

  it('si falla muestra un error con Retry, que vuelve a pedir', async () => {
    suggestionsReturn(
      () => HttpResponse.json({ statusCode: 500, code: 'INTERNAL', message: 'x' }, { status: 500 }),
      () => HttpResponse.json({ users: three }),
    );
    const { user } = renderWithProviders(<WhoToFollow />);

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load suggestions.");
    await user.click(screen.getByTestId('who-to-follow-retry'));

    expect(await screen.findAllByTestId('user-row')).toHaveLength(3);
    expect(requests).toHaveLength(2);
  });

  it('sin sugerencias no se muestra', async () => {
    suggestionsReturn(() => HttpResponse.json({ users: [] }));

    renderWithProviders(<WhoToFollow />);

    await waitFor(() => expect(requests).toHaveLength(1));
    await waitFor(() =>
      expect(screen.queryByTestId('who-to-follow-loading')).not.toBeInTheDocument(),
    );
    expect(screen.queryByTestId('who-to-follow')).not.toBeInTheDocument();
  });

  it('seguir desde el módulo marca la fila "Following" y la deja en la lista', async () => {
    suggestionsReturn(() => HttpResponse.json({ users: three }));
    let followed: string | undefined;
    server.use(
      http.put('/api/users/:username/follow', ({ params }) => {
        followed = String(params.username);
        return HttpResponse.json({ following: true, followerCount: 1 });
      }),
    );
    const { user } = renderWithProviders(<WhoToFollow />);
    const [first] = await screen.findAllByTestId('user-row');

    await user.click(within(first!).getByTestId('follow-button'));

    await waitFor(() => expect(followed).toBe('carla'));
    await waitFor(() =>
      expect(within(first!).getByTestId('follow-button')).toHaveTextContent('Following'),
    );
    // No desaparece bajo el cursor: sigue la misma lista hasta la próxima carga del módulo.
    expect(screen.getAllByTestId('user-row')).toHaveLength(3);
  });

  it('en mobile no pide nada ni se muestra (la columna derecha no existe)', async () => {
    viewport(false);
    suggestionsReturn(() => HttpResponse.json({ users: three }));

    renderWithProviders(<WhoToFollow />);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(requests).toHaveLength(0);
    expect(screen.queryByTestId('who-to-follow')).not.toBeInTheDocument();
    expect(screen.queryByTestId('who-to-follow-loading')).not.toBeInTheDocument();
  });
});
