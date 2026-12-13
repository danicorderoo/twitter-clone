import { fireEvent, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { ComposeDialog } from '@/features/tweets/ComposeDialog';
import { Timeline } from '@/features/tweets/Timeline';
import { renderWithProviders } from '@/test/render';
import { router } from '@/test/router';
import { server } from '@/test/server';
import { ShortcutsProvider } from './shortcuts';

vi.mock('next/navigation', async () => (await import('@/test/router')).mockNavigation());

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

/** Tecla sobre lo que tenga el foco (o el body), como el navegador. */
const press = (key: string, init: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, ...init });

const focusedText = () => document.activeElement?.textContent ?? '';

describe('Atajos de teclado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    viewport(true);
    // jsdom no implementa el scroll: el virtualizador lo llama al ir a un post.
    vi.stubGlobal('scrollTo', vi.fn());
    server.use(
      http.get('/api/timeline', () =>
        HttpResponse.json({ items: [post(1), post(2), post(3)], nextCursor: null }),
      ),
      http.get('/api/auth/me', () => HttpResponse.json({ username: 'ana', id: 'me' })),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  async function timeline() {
    const rendered = renderWithProviders(
      <ShortcutsProvider>
        <ComposeDialog />
        <input data-testid="aside-search-input" aria-label="Search people" />
        <Timeline />
      </ShortcutsProvider>,
    );
    await screen.findByText('Post number 3');
    return rendered;
  }

  it('j y k recorren los posts y el post enfocado es la tarjeta', async () => {
    await timeline();

    press('j');
    await waitFor(() => expect(focusedText()).toContain('Post number 1'));
    expect(document.activeElement).toHaveAttribute('data-testid', 'tweet-card');

    press('j');
    await waitFor(() => expect(focusedText()).toContain('Post number 2'));
    press('j');
    await waitFor(() => expect(focusedText()).toContain('Post number 3'));
    press('j'); // en el último, se queda
    await waitFor(() => expect(focusedText()).toContain('Post number 3'));

    press('k');
    await waitFor(() => expect(focusedText()).toContain('Post number 2'));
    expect(window.scrollTo).toHaveBeenCalled(); // lo lleva a la vista
  });

  it('los posts son enfocables por programa pero no agregan paradas al Tab', async () => {
    await timeline();

    for (const card of screen.getAllByTestId('tweet-card')) {
      expect(card).toHaveAttribute('tabindex', '-1');
    }
  });

  it('l da like al post enfocado', async () => {
    let liked: string | undefined;
    server.use(
      http.put('/api/tweets/:id/like', ({ params }) => {
        liked = String(params.id);
        return HttpResponse.json({ liked: true, likeCount: 1 });
      }),
    );
    await timeline();

    press('j');
    press('j');
    await waitFor(() => expect(focusedText()).toContain('Post number 2'));
    press('l');

    await waitFor(() => expect(liked).toBe(post(2).id));
  });

  it('n abre el compositor', async () => {
    await timeline();

    press('n');

    expect(screen.getByTestId('compose-dialog')).toHaveAttribute('open');
  });

  it('/ enfoca la búsqueda de la columna derecha en desktop', async () => {
    await timeline();

    press('/');

    expect(screen.getByTestId('aside-search-input')).toHaveFocus();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('/ en mobile va a la página de búsqueda', async () => {
    viewport(false);
    await timeline();

    press('/');

    expect(router.push).toHaveBeenCalledWith('/search');
  });

  it('? abre la ayuda con la lista de atajos y "Close" la cierra', async () => {
    const { user } = await timeline();

    press('?', { shiftKey: true });

    const dialog = screen.getByTestId('shortcuts-dialog');
    expect(dialog).toHaveAttribute('open');
    expect(dialog).toHaveAccessibleName('Keyboard shortcuts');
    for (const key of ['j', 'k', 'l', 'n', '/', '?']) {
      expect(dialog.querySelector(`kbd[data-key="${key}"]`)).not.toBeNull();
    }
    await user.click(screen.getByTestId('shortcuts-close'));
    expect(dialog).not.toHaveAttribute('open');
  });

  it('se ignoran al escribir, con Ctrl/Meta/Alt y con un diálogo abierto', async () => {
    const { user } = await timeline();
    const search = screen.getByTestId('aside-search-input');

    await user.click(search);
    await user.keyboard('j');
    expect(search).toHaveFocus();
    expect(search).toHaveValue('j');

    search.blur();
    press('j', { ctrlKey: true });
    press('j', { metaKey: true });
    press('n', { altKey: true });
    expect(document.activeElement).toBe(document.body);
    expect(screen.getByTestId('compose-dialog')).not.toHaveAttribute('open');

    press('?', { shiftKey: true });
    press('j'); // con la ayuda abierta
    expect(document.activeElement?.getAttribute('data-testid')).not.toBe('tweet-card');
    press('n');
    expect(screen.getByTestId('compose-dialog')).not.toHaveAttribute('open');
  });

  it('solo cancela la acción del navegador en los atajos que maneja', async () => {
    await timeline();

    const handled = fireEvent.keyDown(document.body, { key: 'n', cancelable: true });
    const ignored = fireEvent.keyDown(document.body, { key: ' ', cancelable: true });

    expect(handled).toBe(false); // preventDefault
    expect(ignored).toBe(true); // espacio sigue haciendo scroll
  });
});
