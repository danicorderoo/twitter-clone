import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { Timeline } from './Timeline';

type Tweet = components['schemas']['TweetResponse'];

const post = (n: number): Tweet => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  content: `Post number ${n}`,
  createdAt: new Date(Date.now() - n * 60_000).toISOString(),
  imageUrl: null,
  author: {
    avatarUrl: null,
    id: 'b0b0b0b0-0000-4000-8000-000000000002',
    username: 'beto',
    displayName: 'Beto',
  },
  likeCount: 0,
  replyCount: 0,
  replyTo: null,
  likedByMe: false,
  isMine: false,
});

describe('Timeline', () => {
  it('muestra los posts de la primera página', async () => {
    server.use(
      http.get('/api/timeline', () =>
        HttpResponse.json({ items: [post(1), post(2)], nextCursor: null }),
      ),
    );

    renderWithProviders(<Timeline />);

    expect(await screen.findByText('Post number 1')).toBeInTheDocument();
    expect(screen.getAllByTestId('tweet-card')).toHaveLength(2);
    expect(screen.getByTestId('timeline-end')).toBeInTheDocument();
  });

  it('la lista tiene un encabezado "Your timeline" para quien navega por encabezados', async () => {
    server.use(
      http.get('/api/timeline', () => HttpResponse.json({ items: [post(1)], nextCursor: null })),
    );

    renderWithProviders(<Timeline />);

    const heading = await screen.findByRole('heading', { level: 2, name: 'Your timeline' });
    expect(heading).toHaveClass('sr-only');
  });

  it('muestra la foto del autor si la subió, y las iniciales si no', async () => {
    const withPhoto: Tweet = {
      ...post(1),
      author: {
        ...post(1).author,
        avatarUrl: '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png',
      },
    };
    server.use(
      http.get('/api/timeline', () =>
        HttpResponse.json({ items: [withPhoto, post(2)], nextCursor: null }),
      ),
    );

    renderWithProviders(<Timeline />);

    const [first, second] = await screen.findAllByTestId('tweet-card');
    expect(first!.querySelector('img')).toHaveAttribute('src', withPhoto.author.avatarUrl);
    expect(second!.querySelector('img')).toBeNull();
    expect(second).toHaveTextContent('B');
  });

  it('sin posts muestra el estado vacío con un enlace a la búsqueda', async () => {
    server.use(http.get('/api/timeline', () => HttpResponse.json({ items: [], nextCursor: null })));

    renderWithProviders(<Timeline />);

    const empty = await screen.findByTestId('timeline-empty');
    expect(empty).toHaveTextContent('Your timeline is empty');
    expect(screen.getByRole('link', { name: /find people to follow/i })).toHaveAttribute(
      'href',
      '/search',
    );
  });

  it('si falla muestra el error y "Try again" vuelve a pedir', async () => {
    let calls = 0;
    server.use(
      http.get('/api/timeline', () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json(
              { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
              { status: 500 },
            )
          : HttpResponse.json({ items: [post(1)], nextCursor: null });
      }),
    );
    const { user } = renderWithProviders(<Timeline />);

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load your timeline.");
    await user.click(screen.getByTestId('timeline-retry'));

    expect(await screen.findByText('Post number 1')).toBeInTheDocument();
  });

  it('al acercarse al final pide la página siguiente con el cursor', async () => {
    const cursors: (string | null)[] = [];
    server.use(
      http.get('/api/timeline', ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        cursors.push(cursor);
        return cursor
          ? HttpResponse.json({ items: [post(3)], nextCursor: null })
          : HttpResponse.json({ items: [post(1), post(2)], nextCursor: 'next-page' });
      }),
    );

    renderWithProviders(<Timeline />);

    // Con dos posts todo el final de la lista ya es visible: carga la siguiente sola.
    expect(await screen.findByText('Post number 3')).toBeInTheDocument();
    await waitFor(() => expect(cursors).toEqual([null, 'next-page']));
  });
});
