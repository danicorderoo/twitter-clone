import { screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { FakeEventSource, stubEventSource } from '@/test/event-source';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { LiveEventsProvider } from '../live/LiveEventsProvider';
import { AppNav } from '../navigation/AppNav';
import { NotificationList } from './NotificationList';

type Notification = components['schemas']['NotificationResponse'];

const ANA = {
  id: 'a0a0a0a0-0000-4000-8000-000000000001',
  username: 'ana',
  displayName: 'Ana Bello',
  avatarUrl: null,
};
const ME = {
  id: 'b0b0b0b0-0000-4000-8000-000000000001',
  username: 'beto',
  displayName: 'Beto',
  email: 'beto@pulse.test',
  bio: '',
  avatarUrl: null,
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
};
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function notification(n: number, overrides: Partial<Notification> = {}): Notification {
  return {
    id: id(n),
    type: 'follow',
    actor: ANA,
    tweet: null,
    createdAt: new Date(Date.now() - n * 60_000).toISOString(),
    read: true,
    ...overrides,
  };
}

let pages: Notification[][];
let unread: number;
let reads: number;

function page(cursor: string | null) {
  const index = cursor ? Number(cursor) : 0;
  return {
    items: pages[index] ?? [],
    nextCursor: index + 1 < pages.length ? String(index + 1) : null,
  };
}

describe('Página de notificaciones', () => {
  beforeEach(() => {
    reads = 0;
    unread = 0;
    pages = [[]];
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(ME)),
      http.get('/api/notifications', ({ request }) =>
        HttpResponse.json(page(new URL(request.url).searchParams.get('cursor'))),
      ),
      http.get('/api/notifications/unread-count', () => HttpResponse.json({ count: unread })),
      http.post('/api/notifications/read', () => {
        reads += 1;
        unread = 0;
        return new HttpResponse(null, { status: 204 });
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('muestra cada tipo con su texto, el post recortado y el link que corresponde', async () => {
    pages = [
      [
        notification(1, { type: 'like', tweet: { id: id(10), content: 'My first post' } }),
        notification(2, { type: 'reply', tweet: { id: id(11), content: 'Agreed!' } }),
        notification(3, { type: 'follow' }),
      ],
    ];

    renderWithProviders(<NotificationList />);

    const rows = await screen.findAllByTestId('notification');
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringMatching(/Ana Bello liked your post.*My first post/),
      expect.stringMatching(/Ana Bello replied to your post.*Agreed!/),
      expect.stringMatching(/Ana Bello followed you/),
    ]);
    // like: mi post (soy la autora). reply: la respuesta (su autora es ana). follow: su perfil.
    expect(rows[0]).toHaveAttribute('href', `/beto/status/${id(10)}`);
    expect(rows[1]).toHaveAttribute('href', `/ana/status/${id(11)}`);
    expect(rows[2]).toHaveAttribute('href', '/ana');
  });

  it('al abrir marca todas como leídas, pone el contador en 0 y resalta las que eran nuevas', async () => {
    unread = 2;
    pages = [[notification(1, { read: false }), notification(2, { read: false }), notification(3)]];

    renderWithProviders(
      <>
        <AppNav />
        <NotificationList />
      </>,
    );

    const rows = await screen.findAllByTestId('notification');
    await waitFor(() => expect(reads).toBe(1));
    await waitFor(() =>
      expect(screen.getByTestId('nav-notifications')).toHaveAccessibleName('Notifications'),
    );
    expect(rows.map((row) => row.dataset.unread)).toEqual(['true', 'true', undefined]);
    expect(within(rows[0]!).getByText('New')).toHaveClass('sr-only');
  });

  it('si ya estaban todas leídas no vuelve a marcar', async () => {
    pages = [[notification(1)]];

    renderWithProviders(<NotificationList />);

    await screen.findAllByTestId('notification');
    expect(reads).toBe(0);
  });

  it('una nueva en vivo aparece arriba, resaltada, se marca leída y las anteriores siguen resaltadas', async () => {
    stubEventSource();
    pages = [[notification(2, { read: false })]];
    renderWithProviders(
      <LiveEventsProvider>
        <NotificationList />
      </LiveEventsProvider>,
    );
    await screen.findAllByTestId('notification');
    await waitFor(() => expect(reads).toBe(1));

    // La API ya la da por leída (se marcó); llega otra nueva.
    pages = [[notification(1, { read: false }), notification(2)]];
    unread = 1;
    FakeEventSource.current().emit('notification', {});

    await waitFor(() => expect(screen.getAllByTestId('notification')).toHaveLength(2));
    const rows = screen.getAllByTestId('notification');
    expect(rows[0]).toHaveAttribute('href', '/ana');
    expect(rows.map((row) => row.dataset.unread)).toEqual(['true', 'true']);
    await waitFor(() => expect(reads).toBe(2));
  });

  it('pide la página siguiente al llegar al final', async () => {
    pages = [
      Array.from({ length: 20 }, (_, i) => notification(i + 1)),
      [notification(30, { actor: { ...ANA, displayName: 'Last One' } })],
    ];

    renderWithProviders(<NotificationList />);

    expect(await screen.findByText(/Last One/)).toBeInTheDocument();
    expect(screen.getByTestId('notifications-end')).toBeInTheDocument();
  });

  it('vacía: explica qué va a aparecer', async () => {
    renderWithProviders(<NotificationList />);

    expect(await screen.findByTestId('notifications-empty')).toHaveTextContent(
      'No notifications yet',
    );
  });

  it('si falla muestra el error y reintenta', async () => {
    let fail = true;
    server.use(
      http.get('/api/notifications', () =>
        fail
          ? HttpResponse.json(
              { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
              { status: 500 },
            )
          : HttpResponse.json({ items: [notification(1)], nextCursor: null }),
      ),
    );
    const { user } = renderWithProviders(<NotificationList />);

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load your notifications.");
    fail = false;
    await user.click(screen.getByTestId('notifications-retry'));

    expect(await screen.findAllByTestId('notification')).toHaveLength(1);
  });
});
