import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { FollowList } from './FollowList';
import type { UserPage } from './social-cache';

const page: UserPage = {
  items: Array.from({ length: 3 }, (_, n) => ({
    id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
    username: `user${n}`,
    displayName: `User ${n}`,
    bio: '',
    avatarUrl: null,
    followedByMe: false,
    isMe: false,
  })),
  nextCursor: null,
};

describe('FollowList en el servidor', () => {
  it('el HTML inicial ya trae las filas de la primera página, no solo el cierre de la lista', () => {
    // renderToString no corre efectos: es lo que ve el navegador antes de hidratar.
    const html = renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <FollowList username="beto" kind="followers" initialPage={page} />
      </QueryClientProvider>,
    );

    expect(html.match(/data-testid="user-row"/g)).toHaveLength(3);
    expect(html).toContain('User 0');
  });
});
