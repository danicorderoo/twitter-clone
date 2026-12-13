import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { HomeTabs } from './HomeTabs';
import { TrendingPosts } from './TrendingPosts';

type Tweet = components['schemas']['TweetResponse'];

const ME = {
  id: 'a0a0a0a0-0000-4000-8000-000000000001',
  username: 'ana',
  displayName: 'Ana',
  email: 'ana@pulse.test',
  bio: '',
  avatarUrl: null,
  followerCount: 0,
  followingCount: 0,
  tweetCount: 1,
  createdAt: new Date().toISOString(),
};

const tweet = (n: number, overrides: Partial<Tweet> = {}): Tweet => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  content: `Post number ${n}`,
  createdAt: new Date(Date.now() - n * 60_000).toISOString(),
  imageUrl: null,
  author: { id: ME.id, username: 'ana', displayName: 'Ana', avatarUrl: null },
  likeCount: 2,
  replyCount: 0,
  replyTo: null,
  likedByMe: false,
  isMine: true,
  ...overrides,
});

/** Estado de la API simulada: los GET devuelven lo que las mutaciones dejaron. */
let liked: boolean;
let deleted: boolean;
const viral = () => tweet(1, { likeCount: liked ? 3 : 2, likedByMe: liked });
const other = tweet(2, { content: 'Runner-up post' });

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

/** La home y el recuadro de la columna derecha, juntos como en desktop. */
function renderHome() {
  return renderWithProviders(
    <>
      <HomeTabs />
      <TrendingPosts />
    </>,
  );
}

const feed = () => screen.getByRole('feed', { name: 'For you' });
const box = () => screen.getByRole('region', { name: 'Trending on Pulse' });
const boxPost = (text: string) =>
  within(box())
    .getAllByTestId('trending-post')
    .find((link) => link.textContent?.includes(text));

describe('coherencia entre "For you", "Following" y el recuadro', () => {
  beforeEach(() => {
    liked = false;
    deleted = false;
    localStorage.clear();
    viewport(true);
    vi.stubGlobal('scrollTo', vi.fn());
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(ME)),
      http.get('/api/feed/for-you', () =>
        HttpResponse.json({ items: deleted ? [other] : [viral(), other], nextCursor: null }),
      ),
      http.get('/api/timeline', () =>
        HttpResponse.json({ items: deleted ? [other] : [viral(), other], nextCursor: null }),
      ),
      http.get('/api/tweets/trending', () =>
        HttpResponse.json({
          items: deleted
            ? [{ ...other, recentLikes: 1 }]
            : [
                { ...viral(), recentLikes: liked ? 6 : 5 },
                { ...other, recentLikes: 1 },
              ],
        }),
      ),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  async function ready() {
    const view = renderHome();
    await within(await screen.findByRole('feed', { name: 'For you' })).findByText('Post number 1');
    await screen.findByRole('region', { name: 'Trending on Pulse' });
    return view;
  }

  it('un like en "For you" suma en el post y en los likes de hoy del recuadro, sin esperar a la API', async () => {
    let release = () => {};
    const answered = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.put('/api/tweets/:id/like', async () => {
        await answered;
        liked = true;
        return HttpResponse.json({ liked: true, likeCount: 3 });
      }),
    );
    const { user } = await ready();
    const card = within(feed()).getAllByTestId('tweet-card')[0]!;

    await user.click(within(card).getByTestId('like-button'));

    expect(within(card).getByTestId('like-count')).toHaveTextContent('3');
    expect(boxPost('Post number 1')).toHaveTextContent('6 likes today');
    release();
    await waitFor(() => expect(boxPost('Post number 1')).toHaveTextContent('6 likes today'));
    expect(within(card).getByTestId('like-count')).toHaveTextContent('3');
  });

  it('si el like falla, el post y el recuadro vuelven a como estaban', async () => {
    server.use(
      http.put('/api/tweets/:id/like', async () => {
        await delay(20);
        return HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL', message: 'boom' },
          { status: 500 },
        );
      }),
    );
    const { user } = await ready();
    const card = within(feed()).getAllByTestId('tweet-card')[0]!;

    await user.click(within(card).getByTestId('like-button'));
    expect(boxPost('Post number 1')).toHaveTextContent('6 likes today');

    await waitFor(() => expect(boxPost('Post number 1')).toHaveTextContent('5 likes today'));
    expect(within(card).getByTestId('like-count')).toHaveTextContent('2');
  });

  it('borrar un post lo quita del feed y del recuadro, que después se completa con el siguiente', async () => {
    let release = () => {};
    const answered = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.delete('/api/tweets/:id', async () => {
        await answered;
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = await ready();
    const card = within(feed()).getAllByTestId('tweet-card')[0]!;

    await user.click(within(card).getByTestId('tweet-delete-button'));
    await user.click(await screen.findByTestId('tweet-delete-confirm'));

    await waitFor(() =>
      expect(within(feed()).queryByText('Post number 1')).not.toBeInTheDocument(),
    );
    expect(boxPost('Post number 1')).toBeUndefined();
    expect(boxPost('Runner-up post')).toBeDefined();
    release();
    await screen.findByText('Post deleted.');
    expect(within(box()).getAllByTestId('trending-post')).toHaveLength(1);
  });

  it('si el borrado falla, vuelve al feed y al recuadro', async () => {
    server.use(
      http.delete('/api/tweets/:id', async () => {
        await delay(20);
        return HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL', message: 'boom' },
          { status: 500 },
        );
      }),
    );
    const { user } = await ready();
    const card = within(feed()).getAllByTestId('tweet-card')[0]!;

    await user.click(within(card).getByTestId('tweet-delete-button'));
    await user.click(await screen.findByTestId('tweet-delete-confirm'));

    await waitFor(() => expect(boxPost('Post number 1')).toHaveTextContent('5 likes today'));
    expect(within(feed()).getByText('Post number 1')).toBeInTheDocument();
  });

  it('un like en "For you" ya está en "Following" al cambiar de pestaña', async () => {
    server.use(
      http.put('/api/tweets/:id/like', () => {
        liked = true;
        return HttpResponse.json({ liked: true, likeCount: 3 });
      }),
    );
    // "Following" ya cargó antes, y su recarga queda colgada: lo que se ve sale de la caché.
    localStorage.setItem('pulse.homeFeed', 'following');
    const { user } = renderHome();
    await screen.findByRole('feed', { name: 'Timeline' });
    await user.click(screen.getByRole('tab', { name: 'For you' }));
    await within(await screen.findByRole('feed', { name: 'For you' })).findByText('Post number 1');
    server.use(
      http.get('/api/timeline', async () => {
        await delay('infinite');
        return HttpResponse.json({ items: [], nextCursor: null });
      }),
    );

    await user.click(within(feed()).getAllByTestId('like-button')[0]!);
    await user.click(screen.getByRole('tab', { name: 'Following' }));

    const timeline = await screen.findByRole('feed', { name: 'Timeline' });
    expect(within(timeline).getAllByTestId('like-count')[0]).toHaveTextContent('3');
  });
});
