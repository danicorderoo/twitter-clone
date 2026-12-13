import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { TrendingPosts } from './TrendingPosts';

type Trending = components['schemas']['TrendingTweetResponse'];

const viral = (n: number, overrides: Partial<Trending> = {}): Trending => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  content: `Viral post ${n}`,
  createdAt: new Date(Date.now() - n * 3_600_000).toISOString(),
  imageUrl: null,
  author: {
    id: `b0b0b0b0-0000-4000-8000-${String(n).padStart(12, '0')}`,
    username: `author${n}`,
    displayName: `Author ${n}`,
    avatarUrl: null,
  },
  likeCount: 20,
  replyCount: 0,
  replyTo: null,
  likedByMe: false,
  isMine: false,
  recentLikes: 10 - n,
  ...overrides,
});

/** El recuadro de la columna derecha solo existe en desktop (`lg`). */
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

describe('TrendingPosts', () => {
  let requests: URL[];

  beforeEach(() => {
    requests = [];
    viewport(true);
    server.use(
      http.get('/api/tweets/trending', ({ request }) => {
        requests.push(new URL(request.url));
        return HttpResponse.json({
          items: [
            viral(1, { imageUrl: '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.webp' }),
            viral(2),
            viral(9, { recentLikes: 1 }),
          ],
        });
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('muestra hasta 3 posts virales con autor, texto, foto y likes de hoy; cada uno lleva a la página del post', async () => {
    renderWithProviders(<TrendingPosts />);

    const box = await screen.findByRole('region', { name: 'Trending on Pulse' });
    const links = within(box).getAllByTestId('trending-post');
    expect(links).toHaveLength(3);
    expect(links[0]).toHaveAttribute(
      'href',
      '/author1/status/00000000-0000-4000-8000-000000000001',
    );
    expect(links[0]).toHaveAccessibleName('Post by Author 1: Viral post 1');
    expect(links[0]).toHaveTextContent('@author1');
    expect(links[0]).toHaveTextContent('Photo');
    expect(links[0]).toHaveTextContent('9 likes today');
    expect(links[1]).not.toHaveTextContent('Photo');
    expect(links[2]).toHaveTextContent('1 like today');
    expect(within(box).queryByRole('button')).not.toBeInTheDocument();
    expect(requests[0]?.searchParams.get('limit')).toBe('3');
  });

  it('mientras carga muestra un esqueleto', async () => {
    server.use(
      http.get('/api/tweets/trending', async () => {
        await delay('infinite');
        return HttpResponse.json({ items: [] });
      }),
    );

    renderWithProviders(<TrendingPosts />);

    expect(await screen.findByTestId('trending-loading')).toHaveAttribute('aria-busy', 'true');
  });

  it('si falla muestra un error con Retry, que vuelve a pedir', async () => {
    let fail = true;
    server.use(
      http.get('/api/tweets/trending', () =>
        fail
          ? HttpResponse.json(
              { statusCode: 500, code: 'INTERNAL', message: 'boom' },
              { status: 500 },
            )
          : HttpResponse.json({ items: [viral(1)] }),
      ),
    );
    const { user } = renderWithProviders(<TrendingPosts />);

    expect(await screen.findByText("Couldn't load trending posts.")).toBeInTheDocument();
    fail = false;
    await user.click(screen.getByTestId('trending-retry'));

    expect(await screen.findByTestId('trending-post')).toHaveTextContent('Viral post 1');
  });

  it('sin posts virales no se muestra', async () => {
    server.use(http.get('/api/tweets/trending', () => HttpResponse.json({ items: [] })));

    renderWithProviders(<TrendingPosts />);

    await waitFor(() => expect(screen.queryByTestId('trending-loading')).not.toBeInTheDocument());
    expect(screen.queryByTestId('trending')).not.toBeInTheDocument();
    expect(screen.queryByTestId('trending-loading')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
  });

  it('en mobile la columna derecha no existe ni pide nada', async () => {
    viewport(false);

    renderWithProviders(<TrendingPosts />);

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByTestId('trending')).not.toBeInTheDocument();
    expect(screen.queryByTestId('trending-loading')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('la variante de página se muestra también en mobile', async () => {
    viewport(false);

    renderWithProviders(<TrendingPosts variant="page" />);

    expect(await screen.findAllByTestId('trending-post')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: 'Trending on Pulse' })).toBeInTheDocument();
  });
});
