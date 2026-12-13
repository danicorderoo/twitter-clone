import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ShortcutsProvider } from '@/features/navigation/shortcuts';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { ComposeProvider } from './ComposeProvider';
import { PostThread } from './PostThread';
import { Timeline } from './Timeline';

type Tweet = components['schemas']['TweetResponse'];

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ME = {
  id: 'a0a0a0a0-0000-4000-8000-000000000001',
  username: 'me',
  displayName: 'Me',
  email: 'me@pulse.test',
  bio: '',
  avatarUrl: null,
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
  createdAt: '2026-12-01T00:00:00.000Z',
};

function post(n: number, overrides: Partial<Tweet> = {}): Tweet {
  return {
    id: id(n),
    content: `Post number ${n}`,
    createdAt: new Date(Date.now() - (100 - n) * 60_000).toISOString(),
    imageUrl: null,
    author: {
      id: 'b0b0b0b0-0000-4000-8000-000000000001',
      username: 'beto',
      displayName: 'Beto',
      avatarUrl: null,
    },
    likeCount: 0,
    replyCount: 0,
    replyTo: null,
    likedByMe: false,
    isMine: false,
    ...overrides,
  };
}

/** Lo que recibió la API en cada `POST /api/tweets`. */
let posted: unknown[];

function app(ui: React.ReactNode) {
  return renderWithProviders(
    <ShortcutsProvider>
      <ComposeProvider>{ui}</ComposeProvider>
    </ShortcutsProvider>,
  );
}

describe('Responder', () => {
  beforeEach(() => {
    posted = [];
    vi.stubGlobal('scrollTo', vi.fn());
    Element.prototype.scrollIntoView = vi.fn();
    server.use(
      http.get('/api/auth/me', () => HttpResponse.json(ME)),
      http.post('/api/tweets', async ({ request }) => {
        const body = (await request.json()) as { content: string; replyToId?: string };
        posted.push(body);
        return HttpResponse.json(
          post(50, {
            content: body.content,
            author: { id: ME.id, username: 'me', displayName: 'Me', avatarUrl: null },
            isMine: true,
            replyTo: body.replyToId ? { id: body.replyToId, username: 'beto' } : null,
          }),
          { status: 201 },
        );
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  describe('desde una tarjeta', () => {
    beforeEach(() => {
      server.use(
        http.get('/api/timeline', () =>
          HttpResponse.json({ items: [post(1, { replyCount: 2 })], nextCursor: null }),
        ),
      );
    });

    it('el botón muestra las respuestas y abre el modal en modo respuesta con el post de arriba', async () => {
      const { user } = app(<Timeline />);
      const button = await screen.findByRole('button', { name: 'Reply, 2 replies' });
      expect(button).toHaveAttribute('data-testid', 'reply-button');

      await user.click(button);

      const dialog = screen.getByTestId('compose-dialog');
      expect(dialog).toHaveAttribute('open');
      expect(dialog).toHaveAccessibleName('Reply');
      expect(within(dialog).getByTestId('reply-parent')).toHaveTextContent('Post number 1');
      expect(within(dialog).getByText(/Replying to/)).toHaveTextContent('Replying to @beto');
      expect(within(dialog).getByTestId('tweet-composer-input')).toHaveAttribute(
        'placeholder',
        'Post your reply',
      );
      expect(within(dialog).getByTestId('tweet-composer-submit')).toHaveTextContent('Reply');
    });

    it('al responder manda replyToId, suma 1 al contador sin meter la respuesta en el timeline y cierra el modal', async () => {
      const { user } = app(<Timeline />);
      await user.click(await screen.findByRole('button', { name: 'Reply, 2 replies' }));
      const dialog = screen.getByTestId('compose-dialog');

      await user.type(within(dialog).getByTestId('tweet-composer-input'), 'Agreed!');
      await user.click(within(dialog).getByTestId('tweet-composer-submit'));

      expect(await screen.findByRole('button', { name: 'Reply, 3 replies' })).toBeInTheDocument();
      expect(posted).toEqual([{ content: 'Agreed!', replyToId: id(1) }]);
      await waitFor(() => expect(dialog).not.toHaveAttribute('open'));
      expect(screen.getAllByTestId('tweet-card')).toHaveLength(1);
      expect(screen.getByRole('status')).toHaveTextContent('Your reply was sent.');
    });

    it('si la API falla, el contador vuelve y el texto queda para reintentar', async () => {
      server.use(
        http.post('/api/tweets', () =>
          HttpResponse.json(
            { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
            { status: 500 },
          ),
        ),
      );
      const { user } = app(<Timeline />);
      await user.click(await screen.findByRole('button', { name: 'Reply, 2 replies' }));
      const dialog = screen.getByTestId('compose-dialog');

      await user.type(within(dialog).getByTestId('tweet-composer-input'), 'Agreed!');
      await user.click(within(dialog).getByTestId('tweet-composer-submit'));

      expect(await within(dialog).findByRole('alert')).toHaveTextContent("Couldn't post");
      expect(within(dialog).getByTestId('tweet-composer-input')).toHaveValue('Agreed!');
      expect(screen.getAllByRole('button', { name: 'Reply, 2 replies' })[0]).toBeInTheDocument();
    });

    it('la tecla r abre el modal en modo respuesta para el post enfocado', async () => {
      app(<Timeline />);
      const card = await screen.findByTestId('tweet-card');

      card.focus();
      fireEvent.keyDown(card, { key: 'r' });

      expect(screen.getByTestId('compose-dialog')).toHaveAccessibleName('Reply');
      expect(screen.getByTestId('reply-parent')).toHaveTextContent('Post number 1');
    });

    it('el botón "New post" sigue abriendo el modal para un post nuevo', async () => {
      const { user } = app(<Timeline />);
      await user.click(await screen.findByRole('button', { name: 'Reply, 2 replies' }));
      fireEvent.click(screen.getByTestId('compose-close'));

      // `n` registra el compositor de un post nuevo (sin respuesta).
      fireEvent.keyDown(document.body, { key: 'n' });

      const dialog = screen.getByTestId('compose-dialog');
      expect(dialog).toHaveAccessibleName('New post');
      expect(within(dialog).queryByTestId('reply-parent')).not.toBeInTheDocument();
    });
  });

  describe('en la página del post', () => {
    const MAIN = post(3, { replyCount: 1 });
    let replies: Tweet[];

    beforeEach(() => {
      replies = [post(4, { replyTo: { id: id(3), username: 'beto' } })];
      server.use(
        http.get('/api/tweets/:id', () => HttpResponse.json({ tweet: MAIN, ancestors: [] })),
        http.get('/api/tweets/:id/replies', () =>
          HttpResponse.json({ items: replies, nextCursor: null }),
        ),
      );
    });

    it('el compositor de la página responde al post: la respuesta aparece al final y el contador suma 1', async () => {
      const { user } = app(<PostThread id={id(3)} username="beto" />);
      const detail = await screen.findByTestId('post-detail');
      expect(within(detail).getByRole('button', { name: 'Reply, 1 reply' })).toBeInTheDocument();
      const composer = screen.getByTestId('post-reply-composer');
      expect(within(composer).getByTestId('tweet-composer-input')).toHaveAttribute(
        'placeholder',
        'Post your reply',
      );
      await screen.findByText('Post number 4');

      await user.type(within(composer).getByTestId('tweet-composer-input'), 'Me too');
      await user.click(within(composer).getByTestId('tweet-composer-submit'));

      const list = screen.getByRole('feed', { name: 'Replies' });
      await waitFor(() =>
        expect(within(list).getAllByTestId('tweet-card').at(-1)).toHaveTextContent('Me too'),
      );
      expect(within(detail).getByRole('button', { name: 'Reply, 2 replies' })).toBeInTheDocument();
      expect(posted).toEqual([{ content: 'Me too', replyToId: id(3) }]);
    });

    it('borrar una respuesta la saca de la lista y resta 1 al contador', async () => {
      replies = [post(4, { isMine: true, replyTo: { id: id(3), username: 'beto' } })];
      server.use(http.delete('/api/tweets/:id', () => new HttpResponse(null, { status: 204 })));
      const { user } = app(<PostThread id={id(3)} username="beto" />);
      const detail = await screen.findByTestId('post-detail');
      const list = await screen.findByRole('feed', { name: 'Replies' });

      await user.click(within(list).getByTestId('tweet-delete-button'));
      await user.click(within(list).getByTestId('tweet-delete-confirm'));

      await waitFor(() => expect(screen.queryByText('Post number 4')).not.toBeInTheDocument());
      expect(within(detail).getByRole('button', { name: 'Reply, 0 replies' })).toBeInTheDocument();
    });
  });
});
