import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { mockNavigation, router } from '@/test/router';
import { server } from '@/test/server';
import { PostThread } from './PostThread';
import { TweetItem } from './TweetItem';

vi.mock('next/navigation', () => mockNavigation());

type Tweet = components['schemas']['TweetResponse'];

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const AUTHORS = ['ana', 'beto', 'cata'] as const;

function post(n: number, overrides: Partial<Tweet> = {}): Tweet {
  const username = AUTHORS[n % AUTHORS.length]!;
  return {
    id: id(n),
    content: `Post number ${n}`,
    createdAt: '2026-12-13T15:42:00.000Z',
    imageUrl: null,
    author: {
      id: `b0b0b0b0-0000-4000-8000-${String(n % 3).padStart(12, '0')}`,
      username,
      displayName: username.toUpperCase(),
      avatarUrl: null,
    },
    likeCount: 2,
    replyCount: 0,
    replyTo: null,
    likedByMe: false,
    isMine: false,
    ...overrides,
  };
}

/** Un hilo: 1 ← 2 ← 3 (el post 3 es el destacado), con respuestas 4 y 5 al 3. */
const ROOT = post(1, { replyCount: 1 });
const MIDDLE = post(2, { replyCount: 1, replyTo: { id: id(1), username: 'beto' } });
const MAIN = post(3, { replyCount: 2, replyTo: { id: id(2), username: 'cata' } });
const REPLIES = [
  post(4, { replyTo: { id: id(3), username: 'ana' } }),
  post(5, { replyTo: { id: id(3), username: 'ana' } }),
];

describe('PostThread', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('scrollTo', vi.fn());
    // jsdom no implementa scrollIntoView (la página lleva el destacado arriba).
    Element.prototype.scrollIntoView = vi.fn();
    server.use(
      http.get('/api/tweets/:id', ({ params }) =>
        params.id === id(3)
          ? HttpResponse.json({ tweet: MAIN, ancestors: [ROOT, MIDDLE] })
          : HttpResponse.json({ tweet: ROOT, ancestors: [] }),
      ),
      http.get('/api/tweets/:id/replies', ({ params }) =>
        HttpResponse.json({
          items: params.id === id(3) ? REPLIES : [],
          nextCursor: null,
        }),
      ),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('muestra los ancestros en orden, el post destacado con fecha completa y sus respuestas', async () => {
    renderWithProviders(<PostThread id={id(3)} username="ana" />);

    const detail = await screen.findByTestId('post-detail');
    expect(detail).toHaveTextContent('Post number 3');
    expect(await within(detail).findByText('3:42 PM · Dec 13, 2026')).toBeInTheDocument();
    expect(within(detail).getByRole('button', { name: /Like post, 2 likes/ })).toBeInTheDocument();

    const ancestors = within(screen.getByTestId('post-ancestors')).getAllByTestId('tweet-card');
    expect(ancestors.map((card) => card.textContent)).toEqual([
      expect.stringContaining('Post number 1'),
      expect.stringContaining('Post number 2'),
    ]);
    // La línea entre ancestros ya dice a quién responden.
    expect(screen.getByTestId('post-ancestors')).not.toHaveTextContent('Replying to');

    const replies = await screen.findByRole('feed', { name: 'Replies' });
    const cards = within(replies).getAllByTestId('tweet-card');
    expect(cards.map((card) => card.textContent)).toEqual([
      expect.stringContaining('Post number 4'),
      expect.stringContaining('Post number 5'),
    ]);
    expect(replies).not.toHaveTextContent('Replying to');
  });

  it('un post raíz sin respuestas muestra "No replies yet"', async () => {
    renderWithProviders(<PostThread id={id(1)} username="beto" />);

    await screen.findByTestId('post-detail');
    expect(screen.queryByTestId('post-ancestors')).not.toBeInTheDocument();
    expect(await screen.findByTestId('replies-empty')).toHaveTextContent('No replies yet');
  });

  it('si el post no existe muestra "This post doesn\'t exist" con un link a la home', async () => {
    server.use(
      http.get('/api/tweets/:id', () =>
        HttpResponse.json(
          { statusCode: 404, code: 'TWEET_NOT_FOUND', message: 'El tweet no existe' },
          { status: 404 },
        ),
      ),
    );

    renderWithProviders(<PostThread id={id(9)} username="ana" />);

    expect(await screen.findByTestId('post-not-found')).toHaveTextContent(
      "This post doesn't exist",
    );
    expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/home');
  });

  it('si falla por otra razón muestra el error con "Try again"', async () => {
    let calls = 0;
    server.use(
      http.get('/api/tweets/:id', () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(
              { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
              { status: 500 },
            )
          : HttpResponse.json({ tweet: ROOT, ancestors: [] });
      }),
    );
    const { user } = renderWithProviders(<PostThread id={id(1)} username="beto" />);

    await user.click(await screen.findByTestId('post-retry'));

    expect(await screen.findByTestId('post-detail')).toHaveTextContent('Post number 1');
  });

  it('si el username de la URL no es el del autor, la reemplaza por la correcta', async () => {
    renderWithProviders(<PostThread id={id(3)} username="someone" />);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith(`/ana/status/${id(3)}`));
  });

  it('tocar una tarjeta abre su página; tocar sus botones o links, no', async () => {
    const { user } = renderWithProviders(<PostThread id={id(3)} username="ana" />);
    const replies = await screen.findByRole('feed', { name: 'Replies' });
    const [first] = within(replies).getAllByTestId('tweet-card');

    await user.click(within(first!).getByText('Post number 4'));
    expect(router.push).toHaveBeenCalledWith(`/beto/status/${id(4)}`);

    vi.mocked(router.push).mockClear();
    server.use(
      http.put('/api/tweets/:id/like', () => HttpResponse.json({ liked: true, likeCount: 3 })),
    );
    await user.click(within(first!).getByRole('button', { name: /Like post/ }));
    expect(router.push).not.toHaveBeenCalled();
  });

  it('con una tarjeta enfocada, Enter abre su página', async () => {
    renderWithProviders(<PostThread id={id(3)} username="ana" />);
    const [ancestor] = within(await screen.findByTestId('post-ancestors')).getAllByTestId(
      'tweet-card',
    );

    ancestor!.focus();
    fireEvent.keyDown(ancestor!, { key: 'Enter' });

    expect(router.push).toHaveBeenCalledWith(`/beto/status/${id(1)}`);
  });

  it('la hora de cada tarjeta es un link a la página del post', async () => {
    renderWithProviders(<PostThread id={id(3)} username="ana" />);
    const replies = await screen.findByRole('feed', { name: 'Replies' });

    const [permalink] = within(replies).getAllByTestId('tweet-permalink');
    expect(permalink).toHaveAttribute('href', `/beto/status/${id(4)}`);
  });

  it('el like del post destacado se aplica al instante', async () => {
    server.use(
      http.put('/api/tweets/:id/like', () => HttpResponse.json({ liked: true, likeCount: 3 })),
    );
    const { user } = renderWithProviders(<PostThread id={id(3)} username="ana" />);
    const detail = await screen.findByTestId('post-detail');

    await user.click(within(detail).getByRole('button', { name: 'Like post, 2 likes' }));

    expect(
      within(detail).getByRole('button', { name: 'Unlike post, 3 likes' }),
    ).toBeInTheDocument();
  });

  it('borrar el post destacado vuelve a la página anterior (o a la home si se abrió directo)', async () => {
    server.use(
      http.get('/api/tweets/:id', () =>
        HttpResponse.json({ tweet: { ...ROOT, isMine: true }, ancestors: [] }),
      ),
      http.delete('/api/tweets/:id', () => new HttpResponse(null, { status: 204 })),
    );
    const { user } = renderWithProviders(<PostThread id={id(1)} username="beto" />);
    const detail = await screen.findByTestId('post-detail');

    await user.click(within(detail).getByTestId('tweet-delete-button'));
    await user.click(within(detail).getByTestId('tweet-delete-confirm'));

    // jsdom arranca con un historial de una sola entrada: se abrió directo.
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/home'));
  });
});

describe('TweetItem fuera de su conversación', () => {
  it('una respuesta muestra "Replying to @username" con link al perfil', () => {
    renderWithProviders(<TweetItem tweet={post(4, { replyTo: { id: id(3), username: 'ana' } })} />);

    const card = screen.getByTestId('tweet-card');
    expect(card).toHaveTextContent('Replying to @ana');
    expect(within(card).getByRole('link', { name: '@ana' })).toHaveAttribute('href', '/ana');
  });

  it('un post raíz no muestra "Replying to"', () => {
    renderWithProviders(<TweetItem tweet={post(1)} />);

    expect(screen.getByTestId('tweet-card')).not.toHaveTextContent('Replying to');
  });
});
