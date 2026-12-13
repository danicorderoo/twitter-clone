import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { HOME_FEED_STORAGE_KEY, HomeTabs } from './HomeTabs';

type Tweet = components['schemas']['TweetResponse'];

const post = (n: number, who = 'beto', isMine = false): Tweet => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  content: `Post number ${n}`,
  createdAt: new Date(Date.now() - n * 60_000).toISOString(),
  imageUrl: null,
  author: {
    avatarUrl: null,
    id: `b0b0b0b0-0000-4000-8000-${String(n).padStart(12, '0')}`,
    username: who,
    displayName: who,
  },
  likeCount: 0,
  replyCount: 0,
  replyTo: null,
  likedByMe: false,
  isMine,
});

const ME = {
  id: 'a0a0a0a0-0000-4000-8000-000000000001',
  username: 'ana',
  displayName: 'Ana',
  email: 'ana@pulse.test',
  bio: '',
  avatarUrl: null,
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
  createdAt: new Date().toISOString(),
};

describe('HomeTabs', () => {
  let requests: string[];

  beforeEach(() => {
    requests = [];
    localStorage.clear();
    vi.stubGlobal('scrollTo', vi.fn());
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(ME)),
      http.get('/api/feed/for-you', ({ request }) => {
        requests.push(new URL(request.url).pathname);
        return HttpResponse.json({ items: [post(1, 'stranger')], nextCursor: null });
      }),
      http.get('/api/timeline', ({ request }) => {
        requests.push(new URL(request.url).pathname);
        return HttpResponse.json({ items: [post(2, 'friend')], nextCursor: null });
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const tab = (name: string) => screen.getByRole('tab', { name });

  it('reemplaza el título por dos pestañas y abre "For you" la primera vez', async () => {
    renderWithProviders(<HomeTabs />);

    expect(screen.getByRole('heading', { level: 1, name: 'Home' })).toHaveClass('sr-only');
    expect(screen.getByRole('tablist', { name: 'Home feeds' })).toBeInTheDocument();
    expect(tab('For you')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Following')).toHaveAttribute('aria-selected', 'false');
    const panel = screen.getByRole('tabpanel', { name: 'For you' });
    expect(await within(panel).findByText('Post number 1')).toBeInTheDocument();
    expect(requests).toEqual(['/api/feed/for-you']);
  });

  it('elegir "Following" muestra el timeline, vuelve arriba y se recuerda', async () => {
    const { user } = renderWithProviders(<HomeTabs />);
    await screen.findByText('Post number 1');

    await user.click(tab('Following'));

    expect(tab('Following')).toHaveAttribute('aria-selected', 'true');
    const panel = screen.getByRole('tabpanel', { name: 'Following' });
    expect(await within(panel).findByText('Post number 2')).toBeInTheDocument();
    expect(screen.queryByText('Post number 1')).not.toBeInTheDocument();
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(localStorage.getItem(HOME_FEED_STORAGE_KEY)).toBe('following');
  });

  it('abre la última pestaña elegida, sin pedir la otra', async () => {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, 'following');

    renderWithProviders(<HomeTabs />);

    expect(await screen.findByText('Post number 2')).toBeInTheDocument();
    expect(tab('Following')).toHaveAttribute('aria-selected', 'true');
    expect(requests).toEqual(['/api/timeline']);
  });

  it('un valor guardado desconocido vale "For you"', async () => {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, 'trending');

    renderWithProviders(<HomeTabs />);

    expect(tab('For you')).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Post number 1')).toBeInTheDocument();
  });

  it('con el foco en una pestaña, las flechas cambian de pestaña (y una sola está en el Tab)', async () => {
    renderWithProviders(<HomeTabs />);
    expect(tab('For you')).toHaveAttribute('tabindex', '0');
    expect(tab('Following')).toHaveAttribute('tabindex', '-1');
    tab('For you').focus();

    fireEvent.keyDown(tab('For you'), { key: 'ArrowRight' });

    expect(tab('Following')).toHaveAttribute('aria-selected', 'true');
    expect(tab('Following')).toHaveFocus();
    expect(tab('Following')).toHaveAttribute('tabindex', '0');

    fireEvent.keyDown(tab('Following'), { key: 'ArrowLeft' });
    expect(tab('For you')).toHaveAttribute('aria-selected', 'true');
    expect(tab('For you')).toHaveFocus();
  });

  it('"For you" no repite un post que llega en dos páginas', async () => {
    server.use(
      http.get('/api/feed/for-you', ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        return HttpResponse.json(
          cursor
            ? { items: [post(2), post(3)], nextCursor: null }
            : { items: [post(1), post(2)], nextCursor: 'next' },
        );
      }),
    );

    renderWithProviders(<HomeTabs />);

    await screen.findByText('Post number 3');
    expect(screen.getAllByText('Post number 2')).toHaveLength(1);
    expect(screen.getAllByTestId('tweet-card')).toHaveLength(3);
  });

  it('un post nuevo queda arriba de "For you" sin volver a pedirla (no salta al reordenar)', async () => {
    const created = { ...post(9, 'ana', true), content: 'Hello Pulse' };
    let forYouRequests = 0;
    server.use(
      http.post('/api/tweets', () => HttpResponse.json(created, { status: 201 })),
      http.get('/api/feed/for-you', () => {
        forYouRequests += 1;
        // Si se volviera a pedir, otro post con más puntaje quedaría arriba.
        return HttpResponse.json({ items: [post(1), created], nextCursor: null });
      }),
    );
    const { user } = renderWithProviders(<HomeTabs />);
    await screen.findByText('Post number 1');

    await user.type(screen.getByTestId('tweet-composer-input'), 'Hello Pulse');
    await user.click(screen.getByTestId('tweet-composer-submit'));

    await screen.findByText('Your post was sent.');
    const cards = screen.getAllByTestId('tweet-card');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Hello Pulse');
    expect(forYouRequests).toBe(1);
  });

  it('si se publica mientras "For you" carga, la vuelve a pedir y el post no se pierde', async () => {
    const created = { ...post(9, 'ana', true), content: 'Hello Pulse' };
    let posted = false;
    let release = () => {};
    const firstLoad = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post('/api/tweets', () => {
        posted = true;
        return HttpResponse.json(created, { status: 201 });
      }),
      // La primera carga sale antes de publicar y llega después, sin el post nuevo.
      http.get('/api/feed/for-you', async () => {
        if (posted) return HttpResponse.json({ items: [created, post(1)], nextCursor: null });
        await firstLoad;
        return HttpResponse.json({ items: [post(1)], nextCursor: null });
      }),
    );
    const { user } = renderWithProviders(<HomeTabs />);
    await screen.findByTestId('for-you-loading');

    await user.type(screen.getByTestId('tweet-composer-input'), 'Hello Pulse');
    await user.click(screen.getByTestId('tweet-composer-submit'));
    release();

    await waitFor(() =>
      expect(screen.getAllByTestId('tweet-card')[0]).toHaveTextContent('Hello Pulse'),
    );
  });

  it('un post nuevo aparece arriba de "Following"', async () => {
    localStorage.setItem(HOME_FEED_STORAGE_KEY, 'following');
    const created = { ...post(9, 'ana', true), content: 'Hello Pulse' };
    let posted = false;
    server.use(
      http.post('/api/tweets', () => {
        posted = true;
        return HttpResponse.json(created, { status: 201 });
      }),
      // El timeline sí se vuelve a pedir: la API ya lo devuelve primero.
      http.get('/api/timeline', () =>
        HttpResponse.json({ items: posted ? [created, post(2)] : [post(2)], nextCursor: null }),
      ),
    );
    const { user } = renderWithProviders(<HomeTabs />);
    await screen.findByText('Post number 2');

    await user.type(screen.getByTestId('tweet-composer-input'), 'Hello Pulse');
    await user.click(screen.getByTestId('tweet-composer-submit'));

    await waitFor(() =>
      expect(screen.getAllByTestId('tweet-card')[0]).toHaveTextContent('Hello Pulse'),
    );
  });
});
