/**
 * Tests de integración del front para la edición de perfil.
 *
 * Requisitos: 5.2 — WHEN el usuario edita su perfil THE SYSTEM SHALL reflejar los cambios
 * sin recargar la página.
 *
 * Estrategia:
 * - Se monta `EditProfileDialog` con QueryClient que ya tiene el perfil en caché.
 * - MSW intercepta `PATCH /api/users/me`.
 * - Test 1: éxito → `displayName` y `bio` actualizados en caché, diálogo cerrado.
 * - Test 2: 400 → diálogo permanece abierto, mensaje de error en inglés visible.
 */

import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { components } from '@/lib/api/schema';
import { profileKey } from '@/features/social/social-cache';
import { renderWithProviders } from '@/test/render';
import { server } from '@/test/server';
import { EditProfileDialog } from './EditProfileDialog';

vi.mock('next/navigation', async () => (await import('@/test/router')).mockNavigation());

/**
 * jsdom no implementa `HTMLDialogElement.showModal()` ni `.close()`.
 * Los añadimos como stubs mínimos: `showModal` agrega el atributo `open` (que hace
 * que el contenido sea visible en el DOM) y `close` lo quita.
 */
beforeAll(() => {
  if (!HTMLDialogElement.prototype.showModal) {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
  }
  if (!HTMLDialogElement.prototype.close) {
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  }
});

type UserProfile = components['schemas']['UserProfileResponse'];

/** Perfil por defecto del usuario de sesión. */
const baseProfile: UserProfile = {
  avatarUrl: null,
  id: '6f1c0e4a-1111-4222-8333-944445555666',
  username: 'ana',
  displayName: 'Ana Bello',
  bio: 'Building Pulse.',
  createdAt: '2026-12-01T12:00:00.000Z',
  followerCount: 3,
  followingCount: 2,
  tweetCount: 7,
  isMe: true,
  followedByMe: false,
};

/** Monta el diálogo con el perfil ya precargado en la caché de TanStack Query. */
function setup(profile: UserProfile = baseProfile) {
  const rendered = renderWithProviders(
    <EditProfileDialog
      username={profile.username}
      initialDisplayName={profile.displayName}
      initialBio={profile.bio}
      userId={profile.id}
    />,
  );
  // Precarga el perfil en caché para que la actualización optimista lo encuentre.
  rendered.queryClient.setQueryData(profileKey(profile.username), profile);
  return rendered;
}

/** Abre el diálogo haciendo click en el botón "Edit profile". */
async function openDialog(user: ReturnType<typeof setup>['user']) {
  await user.click(screen.getByTestId('edit-profile-button'));
}

describe('EditProfileDialog — edición de perfil', () => {
  it('la edición exitosa actualiza la caché y cierra el diálogo', async () => {
    const updated: UserProfile = {
      ...baseProfile,
      displayName: 'Ana B.',
      bio: 'New bio here.',
    };

    let sentBody: unknown;
    server.use(
      http.patch('/api/users/me', async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(updated);
      }),
    );

    const { user, queryClient } = setup();
    await openDialog(user);

    // El diálogo está abierto: los campos tienen los valores actuales.
    const nameInput = screen.getByTestId('edit-display-name');
    const bioInput = screen.getByTestId('edit-bio');
    expect(nameInput).toHaveValue('Ana Bello');
    expect(bioInput).toHaveValue('Building Pulse.');

    // El usuario edita los campos.
    await user.clear(nameInput);
    await user.type(nameInput, 'Ana B.');
    await user.clear(bioInput);
    await user.type(bioInput, 'New bio here.');

    // Envía el formulario.
    await user.click(screen.getByTestId('edit-profile-submit'));

    // La API recibió el cuerpo correcto.
    await waitFor(() => expect(sentBody).toEqual({ displayName: 'Ana B.', bio: 'New bio here.' }));

    // La caché refleja el nuevo displayName y bio (sin recargar la página).
    await waitFor(() => {
      const cached = queryClient.getQueryData<UserProfile>(profileKey('ana'));
      expect(cached?.displayName).toBe('Ana B.');
      expect(cached?.bio).toBe('New bio here.');
    });

    // El diálogo se cerró: el trigger sigue visible y el campo del diálogo ya no está visible.
    expect(screen.getByTestId('edit-profile-button')).toBeVisible();
    // El <dialog> sigue en el DOM pero sin `open`, por lo que sus elementos no están visibles.
    expect(screen.getByTestId('edit-display-name')).not.toBeVisible();
  });

  it('un error 400 de la API mantiene el diálogo abierto con mensaje en inglés', async () => {
    server.use(
      http.patch('/api/users/me', () =>
        HttpResponse.json(
          {
            statusCode: 400,
            code: 'VALIDATION_ERROR',
            message: 'Validación fallida',
            fields: { displayName: 'vacío' },
          },
          { status: 400 },
        ),
      ),
    );

    const { user } = setup();
    await openDialog(user);

    // Borra el nombre para provocar el 400.
    const nameInput = screen.getByTestId('edit-display-name');
    await user.clear(nameInput);
    await user.type(nameInput, 'x'); // algo para pasar validación local
    await user.click(screen.getByTestId('edit-profile-submit'));

    // Error en inglés visible — la UI no muestra el `message` de la API.
    expect(await screen.findByTestId('edit-display-name-error')).toHaveTextContent(
      'Enter your name (1–50 characters).',
    );

    // El diálogo sigue abierto: los campos siguen presentes.
    expect(screen.getByTestId('edit-display-name')).toBeInTheDocument();
    expect(screen.getByTestId('edit-bio')).toBeInTheDocument();
  });

  it('un error genérico de la API muestra el aviso de formulario y mantiene el diálogo abierto', async () => {
    server.use(
      http.patch('/api/users/me', () =>
        HttpResponse.json(
          { statusCode: 500, code: 'INTERNAL_ERROR', message: 'x' },
          { status: 500 },
        ),
      ),
    );

    const { user } = setup();
    await openDialog(user);

    await user.click(screen.getByTestId('edit-profile-submit'));

    expect(await screen.findByTestId('edit-profile-form-error')).toHaveTextContent(
      'Something went wrong. Please try again.',
    );
    expect(screen.getByTestId('edit-display-name')).toBeInTheDocument();
  });
});
