import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { FakeEventSource, stubEventSource } from '@/test/event-source';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { LiveEventsProvider } from '../live/LiveEventsProvider';
import { HOME_FEED_STORAGE_KEY, HomeTabs } from './HomeTabs';

type Tweet = components['schemas']['TweetResponse'];

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const post = (n: number): Tweet => ({
  id: id(n),
  content: `Post number ${n}`,
  createdAt: new Date(Date.now() - (100 - n) * 60_000).toISOString(),
  imageUrl: null,
  author: {
    avatarUrl: null,
    id: 'b0b0b0b0-0000-4000-8000-000000000001',
    username: 'beto',
    displayName: 'Beto',
  },
  likeCount: 0,
  replyCount: 0,
  replyTo: null,
  likedByMe: false,
  isMine: false,
});
const live = (n: number) => FakeEventSource.current().emit('post', { id: id(n), authorId: 'beto' });

function renderHome() {
  return renderWithProviders(
    <LiveEventsProvider>
      <HomeTabs />
    </LiveEventsProvider>,
  );
}

describe('Posts nuevos en vivo', () => {
  /** Lo que devuelve `GET /api/timeline`: cambia cuando "llegan" posts nuevos. */
  let timeline: Tweet[];

  beforeEach(() => {
    stubEventSource();
    vi.stubGlobal('scrollTo', vi.fn());
    localStorage.clear();
    timeline = [post(1)];
    server.use(
      http.get('/api/timeline', () => HttpResponse.json({ items: timeline, nextCursor: null })),
      http.get('/api/feed/for-you', () =>
        HttpResponse.json({ items: [post(1)], nextCursor: null }),
      ),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('abre una sola conexión a /api/events y la cierra al desmontar', () => {
    const { unmount } = renderHome();

    expect(FakeEventSource.instances).toHaveLength(1);
    expect(FakeEventSource.current().url).toBe('/api/events');

    unmount();
    expect(FakeEventSource.instances[0]!.closed).toBe(true);
  });

  it('en "Following" muestra "Show N posts" sin repetidos; al tocarlo carga, vuelve arriba y desaparece', async () => {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, 'following');
    const { user } = renderHome();
    await screen.findByText('Post number 1');
    expect(screen.queryByTestId('new-posts-button')).not.toBeInTheDocument();

    live(2);
    expect(screen.getByTestId('new-posts-button')).toHaveTextContent('Show 1 post');
    live(2);
    live(3);
    expect(screen.getByTestId('new-posts-button')).toHaveTextContent('Show 2 posts');

    timeline = [post(3), post(2), post(1)];
    vi.mocked(window.scrollTo).mockClear();
    await user.click(screen.getByTestId('new-posts-button'));

    const panel = screen.getByRole('tabpanel');
    await waitFor(() =>
      expect(within(panel).getAllByTestId('tweet-card')[0]).toHaveTextContent('Post number 3'),
    );
    expect(screen.queryByTestId('new-posts-button')).not.toBeInTheDocument();
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
  });

  it('un aviso de un post que ya está en el timeline no cuenta', async () => {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, 'following');
    renderHome();
    await screen.findByText('Post number 1');

    live(1);

    expect(screen.queryByTestId('new-posts-button')).not.toBeInTheDocument();
  });

  it('en "For you" no muestra el botón, pero la pestaña "Following" lleva la cuenta', async () => {
    renderHome();
    await screen.findByText('Post number 1');

    live(2);
    live(3);

    expect(screen.queryByTestId('new-posts-button')).not.toBeInTheDocument();
    expect(screen.getByTestId('tab-following-count')).toHaveTextContent('2');
    expect(screen.getByRole('tab', { name: /Following/ })).toHaveAccessibleName(
      'Following, 2 new posts',
    );
  });

  it('al abrir "Following" el timeline ya trae los posts nuevos y la cuenta desaparece', async () => {
    const { user } = renderHome();
    await screen.findByText('Post number 1');
    live(2);
    timeline = [post(2), post(1)];

    await user.click(screen.getByTestId('tab-following'));

    await screen.findByText('Post number 2');
    expect(screen.queryByTestId('new-posts-button')).not.toBeInTheDocument();
    expect(screen.queryByTestId('tab-following-count')).not.toBeInTheDocument();
  });

  it('anuncia los posts nuevos a los lectores de pantalla', async () => {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, 'following');
    renderHome();
    await screen.findByText('Post number 1');

    live(2);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1 new post'));
    live(3);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('2 new posts'));
  });

  it('ignora eventos que no son posts válidos', async () => {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, 'following');
    renderHome();
    await screen.findByText('Post number 1');

    FakeEventSource.current().emit('post', { nope: true });
    FakeEventSource.current().emit('ping', {});

    expect(screen.queryByTestId('new-posts-button')).not.toBeInTheDocument();
  });
});
