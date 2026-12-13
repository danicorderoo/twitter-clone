/**
 * Foto de perfil en el diálogo de edición: vista previa, validación antes de subir, errores de la
 * API anunciados, y que un reintento tras un fallo del texto no vuelva a subir la foto.
 */
import { File as NodeFile } from 'node:buffer';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { LIMITS } from '@tc/shared';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { router } from '@/test/router';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { EditProfileDialog } from './EditProfileDialog';

vi.mock('next/navigation', async () => (await import('@/test/router')).mockNavigation());

type UserProfile = components['schemas']['UserProfileResponse'];

const AVATAR_URL = '/api/media/0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png';

const profile: UserProfile = {
  id: '6f1c0e4a-1111-4222-8333-944445555666',
  username: 'ana',
  displayName: 'Ana Bello',
  bio: '',
  avatarUrl: null,
  createdAt: '2026-12-01T12:00:00.000Z',
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
  isMe: true,
  followedByMe: false,
};

/** Ver tweet-images.test: el `fetch` de Node solo serializa sus propios `File`/`FormData`. */
const NodeFormData = (await new Response(new URLSearchParams('x=1')).formData())
  .constructor as typeof FormData;

const image = (name = 'me.png', type = 'image/png', bytes = 4) =>
  new NodeFile([new Uint8Array(bytes)], name, { type }) as unknown as File;

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});

describe('EditProfileDialog — foto de perfil', () => {
  let uploads: File[];
  let textSaves: number;

  beforeEach(() => {
    uploads = [];
    textSaves = 0;
    router.refresh.mockClear();
    URL.createObjectURL = vi.fn(() => 'blob:pulse/preview');
    URL.revokeObjectURL = vi.fn();
    vi.stubGlobal('FormData', NodeFormData);
    vi.stubGlobal('File', NodeFile);
    server.use(
      http.patch('/api/users/me/avatar', async ({ request }) => {
        const file = (await request.formData()).get('avatar');
        if (file instanceof NodeFile) uploads.push(file as unknown as File);
        return HttpResponse.json({ ...profile, avatarUrl: AVATAR_URL });
      }),
      http.patch('/api/users/me', () => {
        textSaves += 1;
        return HttpResponse.json(profile);
      }),
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function open() {
    const rendered = renderWithProviders(
      <EditProfileDialog
        username="ana"
        initialDisplayName="Ana Bello"
        initialBio=""
        initialAvatarUrl={null}
        userId={profile.id}
      />,
    );
    await rendered.user.click(screen.getByTestId('edit-profile-button'));
    return rendered;
  }

  const photo = () => screen.getByRole('dialog').querySelector('img');

  it('muestra la vista previa, sube la foto en el campo `avatar`, guarda y refresca el perfil', async () => {
    const { user } = await open();

    await user.upload(screen.getByTestId('avatar-input'), image('me.png'));

    expect(photo()).toHaveAttribute('src', 'blob:pulse/preview');
    expect(screen.getByTestId('avatar-upload-button')).toHaveTextContent('Change photo');
    expect(uploads).toHaveLength(0); // nada se sube hasta guardar

    await user.click(screen.getByTestId('edit-profile-submit'));

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(uploads.map((f) => f.name)).toEqual(['me.png']);
    expect(textSaves).toBe(1);
    expect(screen.getByTestId('edit-display-name')).not.toBeVisible();
  });

  it('un tipo que la API no acepta (SVG) se avisa con un alert y no se sube', async () => {
    const { user } = await open();

    fireEvent.change(screen.getByTestId('avatar-input'), {
      target: { files: [image('logo.svg', 'image/svg+xml')] },
    });

    expect(screen.getByRole('alert')).toHaveTextContent('Choose a JPEG, PNG, GIF or WebP image.');
    expect(photo()).toBeNull(); // sigue el placeholder

    await user.click(screen.getByTestId('edit-profile-submit'));
    await waitFor(() => expect(textSaves).toBe(1));
    expect(uploads).toHaveLength(0);
  });

  it('una imagen de más de 5 MB se avisa antes de subir', async () => {
    await open();

    fireEvent.change(screen.getByTestId('avatar-input'), {
      target: { files: [image('big.png', 'image/png', LIMITS.imageMaxBytes + 1)] },
    });

    expect(screen.getByTestId('avatar-error')).toHaveTextContent('Image must be under 5 MB.');
  });

  it('si la API rechaza la foto, muestra su motivo, no guarda el texto y el diálogo sigue abierto', async () => {
    server.use(
      http.patch('/api/users/me/avatar', () =>
        HttpResponse.json(
          { statusCode: 400, code: 'INVALID_IMAGE', message: 'tipo' },
          { status: 400 },
        ),
      ),
    );
    const { user } = await open();

    await user.upload(screen.getByTestId('avatar-input'), image());
    await user.click(screen.getByTestId('edit-profile-submit'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Choose a JPEG, PNG, GIF or WebP image.',
    );
    expect(textSaves).toBe(0);
    expect(screen.getByTestId('edit-display-name')).toBeVisible();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('si la foto subió pero falla el texto, reintentar no vuelve a subir la foto', async () => {
    let failText = true;
    server.use(
      http.patch('/api/users/me', () => {
        textSaves += 1;
        return failText
          ? HttpResponse.json({ statusCode: 500, code: 'INTERNAL', message: 'x' }, { status: 500 })
          : HttpResponse.json(profile);
      }),
    );
    const { user } = await open();

    await user.upload(screen.getByTestId('avatar-input'), image());
    await user.click(screen.getByTestId('edit-profile-submit'));
    expect(await screen.findByTestId('edit-profile-form-error')).toBeInTheDocument();
    expect(uploads).toHaveLength(1);
    expect(photo()).toHaveAttribute('src', 'blob:pulse/preview'); // la vista previa se mantiene

    failText = false;
    await user.click(screen.getByTestId('edit-profile-submit'));

    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(uploads).toHaveLength(1);
    expect(textSaves).toBe(2);
  });
});
