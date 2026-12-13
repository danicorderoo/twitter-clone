import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CurrentUser } from '@/features/auth/useCurrentUser';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { ComposeDialog } from './ComposeDialog';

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

describe('ComposeDialog', () => {
  beforeEach(() => {
    server.use(http.get('/api/auth/me', () => HttpResponse.json(me)));
  });

  it('el compositor se monta solo al abrir el modal y toma el foco', async () => {
    const { user } = renderWithProviders(<ComposeDialog />);

    expect(screen.queryByTestId('tweet-composer-input')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'New post' }));

    expect(screen.getByTestId('compose-dialog')).toHaveAttribute('open');
    expect(screen.getByTestId('tweet-composer-input')).toHaveFocus();
  });

  it('publica y se cierra cuando la API confirma el post', async () => {
    let sent: unknown;
    server.use(
      http.post('/api/tweets', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json(
          {
            id: 'a1b2c3d4-0000-4000-8000-000000000009',
            content: 'From the dialog',
            createdAt: new Date().toISOString(),
            author: { id: me.id, username: me.username, displayName: me.displayName },
            likeCount: 0,
            likedByMe: false,
            isMine: true,
          },
          { status: 201 },
        );
      }),
    );
    const { user } = renderWithProviders(<ComposeDialog />);

    await user.click(screen.getByTestId('compose-button'));
    await user.type(screen.getByTestId('tweet-composer-input'), 'From the dialog');
    await user.click(screen.getByTestId('tweet-composer-submit'));

    await waitFor(() => expect(screen.getByTestId('compose-dialog')).not.toHaveAttribute('open'));
    expect(sent).toEqual({ content: 'From the dialog' });
    expect(screen.queryByTestId('tweet-composer-input')).not.toBeInTheDocument();
  });

  it('si la API falla, el modal sigue abierto con el texto y el aviso', async () => {
    server.use(
      http.post('/api/tweets', () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
          { status: 500 },
        ),
      ),
    );
    const { user } = renderWithProviders(<ComposeDialog />);

    await user.click(screen.getByTestId('compose-button'));
    await user.type(screen.getByTestId('tweet-composer-input'), 'Will fail');
    await user.click(screen.getByTestId('tweet-composer-submit'));

    expect(await screen.findByText("Couldn't post. Try again.")).toBeInTheDocument();
    expect(screen.getByTestId('compose-dialog')).toHaveAttribute('open');
    expect(screen.getByTestId('tweet-composer-input')).toHaveValue('Will fail');
  });

  it('"Close" cierra el modal y descarta el borrador', async () => {
    const { user } = renderWithProviders(<ComposeDialog />);

    await user.click(screen.getByTestId('compose-button'));
    await user.type(screen.getByTestId('tweet-composer-input'), 'Draft');
    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.getByTestId('compose-dialog')).not.toHaveAttribute('open');
    await user.click(screen.getByTestId('compose-button'));
    expect(screen.getByTestId('tweet-composer-input')).toHaveValue('');
  });
});
