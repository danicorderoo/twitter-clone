import { screen, waitFor, within } from '@testing-library/react';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { ComposeTweet } from './ComposeTweet';
import { TIMELINE_KEY, type TimelineData } from './timeline-cache';
import { TweetItem } from './TweetItem';

type Tweet = components['schemas']['TweetResponse'];
type CurrentUser = components['schemas']['CurrentUserResponse'];

const me: CurrentUser = {
  avatarUrl: null,
  id: '6f1c0e4a-1111-4222-8333-944445555666',
  email: 'ana@pulse.test',
  username: 'ana',
  displayName: 'Ana Bello',
  bio: '',
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
  createdAt: '2026-12-01T12:00:00.000Z',
};

function tweet(overrides: Partial<Tweet> = {}): Tweet {
  return {
    id: 'a1b2c3d4-0000-4000-8000-000000000001',
    content: 'An older post',
    createdAt: new Date(Date.now() - 3 * 60_000).toISOString(),
    imageUrl: null,
    author: {
      avatarUrl: null,
      id: 'b0b0b0b0-0000-4000-8000-000000000002',
      username: 'beto',
      displayName: 'Beto',
    },
    likeCount: 2,
    replyCount: 0,
    replyTo: null,
    likedByMe: false,
    isMine: false,
    ...overrides,
  };
}

const timeline = (...items: Tweet[]): TimelineData => ({
  pages: [{ items, nextCursor: null }],
  pageParams: [null],
});

function firstItems(data: TimelineData | undefined) {
  return data?.pages[0]?.items ?? [];
}

describe('Componer un post', () => {
  function setup(initial: TimelineData = timeline(tweet())) {
    server.use(http.get('/api/auth/me', () => HttpResponse.json(me)));
    const rendered = renderWithProviders(<ComposeTweet />);
    rendered.queryClient.setQueryData(TIMELINE_KEY, initial);
    return rendered;
  }

  it('muestra los caracteres restantes y solo habilita "Post" con 1 a 280 caracteres', async () => {
    const { user } = setup();
    const input = screen.getByTestId('tweet-composer-input');
    const submit = screen.getByTestId('tweet-composer-submit');
    const counter = screen.getByTestId('tweet-char-counter');

    expect(counter).toHaveTextContent('280');
    expect(submit).toBeDisabled();

    await user.type(input, '   ');
    expect(submit).toBeDisabled(); // solo espacios

    await user.clear(input);
    await user.type(input, 'Hi 😀');
    expect(counter).toHaveTextContent('276'); // el emoji cuenta como uno
    expect(submit).toBeEnabled();

    await user.clear(input);
    await user.click(input);
    await user.paste('a'.repeat(281));
    expect(counter).toHaveTextContent('-1');
    expect(submit).toBeDisabled();
  });

  it('al publicar, el post aparece primero en el timeline sin recargar y el compositor se limpia', async () => {
    let sent: unknown;
    const created = tweet({
      id: 'c0ffee00-0000-4000-8000-000000000003',
      content: 'Hello Pulse',
      createdAt: new Date().toISOString(),
      imageUrl: null,
      author: { avatarUrl: null, id: me.id, username: me.username, displayName: me.displayName },
      likeCount: 0,
      isMine: true,
    });
    server.use(
      http.post('/api/tweets', async ({ request }) => {
        sent = await request.json();
        await delay(50);
        return HttpResponse.json(created, { status: 201 });
      }),
      http.get('/api/timeline', () =>
        HttpResponse.json({ items: [created, tweet()], nextCursor: null }),
      ),
    );
    const { user, queryClient } = setup();
    await waitFor(() => expect(queryClient.getQueryData(['me'])).toBeTruthy());

    await user.type(screen.getByTestId('tweet-composer-input'), '  Hello Pulse ');
    await user.click(screen.getByTestId('tweet-composer-submit'));

    // Optimista: ya está primero (todavía sin confirmar) y el compositor quedó vacío.
    const optimistic = firstItems(queryClient.getQueryData<TimelineData>(TIMELINE_KEY));
    expect(optimistic[0]).toMatchObject({
      content: 'Hello Pulse',
      isMine: true,
      author: { username: 'ana' },
    });
    expect(optimistic).toHaveLength(2);
    expect(screen.getByTestId('tweet-composer-input')).toHaveValue('');
    // Todavía no se anuncia: el lector espera a que la API confirme.
    expect(screen.getByTestId('live-announcer')).toHaveTextContent('');

    // Confirmado: el post real reemplaza al optimista.
    await waitFor(() =>
      expect(firstItems(queryClient.getQueryData<TimelineData>(TIMELINE_KEY))[0]?.id).toBe(
        created.id,
      ),
    );
    expect(sent).toEqual({ content: 'Hello Pulse' });
    await waitFor(() =>
      expect(screen.getByTestId('live-announcer')).toHaveTextContent('Your post was sent.'),
    );
  });

  it('si la API falla, quita el post optimista, devuelve el texto al compositor y avisa', async () => {
    server.use(
      http.post('/api/tweets', () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
          { status: 500 },
        ),
      ),
      http.get('/api/timeline', () => HttpResponse.json({ items: [tweet()], nextCursor: null })),
    );
    const { user, queryClient } = setup();
    await waitFor(() => expect(queryClient.getQueryData(['me'])).toBeTruthy());

    await user.type(screen.getByTestId('tweet-composer-input'), 'Will fail');
    await user.click(screen.getByTestId('tweet-composer-submit'));

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't post. Try again.");
    expect(screen.getByTestId('tweet-composer-input')).toHaveValue('Will fail');
    expect(
      firstItems(queryClient.getQueryData<TimelineData>(TIMELINE_KEY)).map((t) => t.content),
    ).toEqual(['An older post']);
  });
});

describe('Borrar un post', () => {
  it('el autor lo borra tras confirmar y desaparece de la lista', async () => {
    let deletedId: string | undefined;
    server.use(
      http.delete('/api/tweets/:id', ({ params }) => {
        deletedId = String(params.id);
        return new HttpResponse(null, { status: 204 });
      }),
      http.get('/api/timeline', () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    const mine = tweet({ isMine: true, content: 'Mine' });
    const { user, queryClient } = renderWithProviders(<TweetItem tweet={mine} />);
    queryClient.setQueryData(
      TIMELINE_KEY,
      timeline(mine, tweet({ id: 'other', content: 'Other' })),
    );

    await user.click(screen.getByTestId('tweet-delete-button'));
    expect(deletedId).toBeUndefined(); // pide confirmación antes de borrar
    await user.click(within(screen.getByTestId('tweet-card')).getByTestId('tweet-delete-confirm'));

    await waitFor(() => expect(deletedId).toBe(mine.id));
    expect(
      firstItems(queryClient.getQueryData<TimelineData>(TIMELINE_KEY)).map((t) => t.content),
    ).toEqual(['Other']);
    // La tarjeta ya se desmontó (borrado optimista) y el anuncio llega igual.
    await waitFor(() =>
      expect(screen.getByTestId('live-announcer')).toHaveTextContent('Post deleted.'),
    );
  });

  it('cancelar la confirmación no borra nada', async () => {
    const mine = tweet({ isMine: true });
    const { user } = renderWithProviders(<TweetItem tweet={mine} />);

    await user.click(screen.getByTestId('tweet-delete-button'));
    await user.click(screen.getByTestId('tweet-delete-cancel'));

    expect(screen.getByTestId('tweet-delete-button')).toBeInTheDocument();
  });

  it('en un post ajeno no hay botón de borrar', () => {
    renderWithProviders(<TweetItem tweet={tweet({ isMine: false })} />);

    expect(screen.queryByTestId('tweet-delete-button')).not.toBeInTheDocument();
  });

  it('si el borrado falla, el post vuelve a la lista y se avisa', async () => {
    server.use(
      http.delete('/api/tweets/:id', () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
          { status: 500 },
        ),
      ),
      http.get('/api/timeline', () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    const mine = tweet({ isMine: true, content: 'Mine' });
    const { user, queryClient } = renderWithProviders(<TweetItem tweet={mine} />);
    queryClient.setQueryData(TIMELINE_KEY, timeline(mine));

    await user.click(screen.getByTestId('tweet-delete-button'));
    await user.click(screen.getByTestId('tweet-delete-confirm'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "Couldn't delete the post. Try again.",
    );
    // El error es una alerta donde ocurrió; la región educada no anuncia un éxito.
    expect(screen.getByTestId('live-announcer')).toHaveTextContent('');
    expect(
      firstItems(queryClient.getQueryData<TimelineData>(TIMELINE_KEY)).map((t) => t.content),
    ).toEqual(['Mine']);
  });
});
