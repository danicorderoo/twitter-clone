import { File as NodeFile } from 'node:buffer';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { LIMITS } from '@tc/shared';
import { delay, http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TweetCard } from '@/components/organisms/TweetCard';
import type { components } from '@/lib/api/schema';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { ComposeTweet } from './ComposeTweet';
import { TIMELINE_KEY, type TimelineData } from './timeline-cache';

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

const MEDIA_URL = '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png';

function created(overrides: Partial<Tweet> = {}): Tweet {
  return {
    id: 'c0ffee00-0000-4000-8000-000000000003',
    content: '',
    createdAt: new Date().toISOString(),
    imageUrl: MEDIA_URL,
    author: { avatarUrl: null, id: me.id, username: me.username, displayName: me.displayName },
    likeCount: 0,
    replyCount: 0,
    replyTo: null,
    likedByMe: false,
    isMine: true,
    ...overrides,
  };
}

/**
 * jsdom trae sus propios `File`/`FormData`, que el `fetch` de Node (el que intercepta MSW) no sabe
 * serializar. Para que el multipart viaje de verdad se usan los de Node en estos tests.
 */
const NodeFormData = (await new Response(new URLSearchParams('x=1')).formData())
  .constructor as typeof FormData;

const png = (name = 'pixel.png') =>
  new NodeFile([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], name, {
    type: 'image/png',
  }) as unknown as File;

function firstItems(data: TimelineData | undefined) {
  return data?.pages[0]?.items ?? [];
}

describe('Imágenes en el compositor', () => {
  let nextBlob = 0;

  beforeEach(() => {
    nextBlob = 0;
    // jsdom no implementa las URLs de objetos: cada archivo recibe una URL blob: distinta.
    URL.createObjectURL = vi.fn(() => `blob:pulse/${++nextBlob}`);
    URL.revokeObjectURL = vi.fn();
    vi.stubGlobal('FormData', NodeFormData);
    vi.stubGlobal('File', NodeFile);
    server.use(http.get('/api/auth/me', () => HttpResponse.json(me)));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function setup() {
    const rendered = renderWithProviders(<ComposeTweet />);
    rendered.queryClient.setQueryData<TimelineData>(TIMELINE_KEY, {
      pages: [{ items: [], nextCursor: null }],
      pageParams: [null],
    });
    return rendered;
  }

  it('al elegir una imagen muestra la vista previa y habilita "Post" aunque no haya texto', async () => {
    const { user } = setup();
    const submit = screen.getByTestId('tweet-composer-submit');
    expect(submit).toBeDisabled();

    await user.upload(screen.getByTestId('tweet-image-input'), png());

    expect(screen.getByTestId('tweet-image-preview')).toHaveAttribute('src', 'blob:pulse/1');
    expect(submit).toBeEnabled();
    // Una imagen por post: el botón de adjuntar se deshabilita.
    expect(screen.getByRole('button', { name: 'Add image' })).toBeDisabled();
  });

  it('"Remove image" quita la vista previa y libera la URL local', async () => {
    const { user } = setup();
    await user.upload(screen.getByTestId('tweet-image-input'), png());

    await user.click(screen.getByRole('button', { name: 'Remove image' }));

    expect(screen.queryByTestId('tweet-image-preview')).not.toBeInTheDocument();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pulse/1');
    expect(screen.getByTestId('tweet-composer-submit')).toBeDisabled();
  });

  it.each([
    ['un tipo no permitido', new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' })],
    [
      'una imagen de más de 5 MB',
      new File([new Uint8Array(LIMITS.imageMaxBytes + 1)], 'big.png', { type: 'image/png' }),
    ],
  ])('rechaza %s antes de subir, con un aviso', async (_, file) => {
    setup();

    fireEvent.change(screen.getByTestId('tweet-image-input'), { target: { files: [file] } });

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Images must be JPEG, PNG, GIF or WebP, up to 5 MB.',
    );
    expect(screen.queryByTestId('tweet-image-preview')).not.toBeInTheDocument();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('publica como multipart con texto e imagen; el post optimista muestra la imagen local y luego la real', async () => {
    let received:
      { content: FormDataEntryValue | null; image: FormDataEntryValue | null } | undefined;
    server.use(
      http.post('/api/tweets', async ({ request }) => {
        const form = await request.formData();
        received = { content: form.get('content'), image: form.get('image') };
        await delay(50);
        return HttpResponse.json(created({ content: 'Sunset' }), { status: 201 });
      }),
      http.get('/api/timeline', () =>
        HttpResponse.json({ items: [created({ content: 'Sunset' })], nextCursor: null }),
      ),
    );
    const { user, queryClient } = setup();
    await waitFor(() => expect(queryClient.getQueryData(['me'])).toBeTruthy());

    await user.type(screen.getByTestId('tweet-composer-input'), 'Sunset');
    await user.upload(screen.getByTestId('tweet-image-input'), png('sunset.png'));
    await user.click(screen.getByTestId('tweet-composer-submit'));

    // Optimista: imagen local mientras la API responde; el compositor queda vacío.
    await waitFor(() =>
      expect(firstItems(queryClient.getQueryData(TIMELINE_KEY))[0]).toMatchObject({
        content: 'Sunset',
        imageUrl: 'blob:pulse/1',
      }),
    );
    expect(screen.queryByTestId('tweet-image-preview')).not.toBeInTheDocument();

    await waitFor(() =>
      expect(firstItems(queryClient.getQueryData(TIMELINE_KEY))[0]?.imageUrl).toBe(MEDIA_URL),
    );
    expect(received?.content).toBe('Sunset');
    expect(received?.image).toBeInstanceOf(NodeFile);
    expect((received?.image as File).name).toBe('sunset.png');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:pulse/1');
  });

  it('sin imagen sigue publicando como JSON', async () => {
    let contentType: string | null = null;
    server.use(
      http.post('/api/tweets', ({ request }) => {
        contentType = request.headers.get('content-type');
        return HttpResponse.json(created({ content: 'Text only', imageUrl: null }), {
          status: 201,
        });
      }),
      http.get('/api/timeline', () => HttpResponse.json({ items: [], nextCursor: null })),
    );
    const { user } = setup();

    await user.type(screen.getByTestId('tweet-composer-input'), 'Text only');
    await user.click(screen.getByTestId('tweet-composer-submit'));

    await waitFor(() => expect(contentType).toBe('application/json'));
  });

  it('si la API rechaza la imagen, vuelven el texto y la imagen con un aviso propio', async () => {
    server.use(
      http.post('/api/tweets', () =>
        HttpResponse.json(
          { statusCode: 400, code: 'INVALID_IMAGE', message: 'La imagen tiene que ser…' },
          { status: 400 },
        ),
      ),
    );
    const { user, queryClient } = setup();

    await user.type(screen.getByTestId('tweet-composer-input'), 'Fake');
    await user.upload(screen.getByTestId('tweet-image-input'), png('fake.png'));
    await user.click(screen.getByTestId('tweet-composer-submit'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Images must be JPEG, PNG, GIF or WebP, up to 5 MB.',
    );
    expect(screen.getByTestId('tweet-composer-input')).toHaveValue('Fake');
    expect(screen.getByTestId('tweet-image-preview')).toHaveAttribute('src', 'blob:pulse/1');
    expect(firstItems(queryClient.getQueryData(TIMELINE_KEY))).toEqual([]);
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });
});

describe('TweetCard con imagen', () => {
  it('muestra la imagen con un texto alternativo y omite el párrafo vacío', () => {
    renderWithProviders(<TweetCard tweet={created()} />);

    const image = screen.getByTestId('tweet-image');
    expect(image).toHaveAttribute('src', MEDIA_URL);
    expect(image).toHaveAccessibleName('Image posted by @ana');
    // Carga diferida y decodificada fuera del hilo principal: no traba el scroll del timeline.
    expect(image).toHaveAttribute('loading', 'lazy');
    expect(image).toHaveAttribute('decoding', 'async');
    expect(screen.getByTestId('tweet-card').querySelector('p')).toBeNull();
  });

  it('sin imagen no renderiza ninguna', () => {
    renderWithProviders(<TweetCard tweet={created({ content: 'Hi', imageUrl: null })} />);

    expect(screen.queryByTestId('tweet-image')).not.toBeInTheDocument();
  });
});
