'use client';

import { LIMITS } from '@tc/shared';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Button } from '@/components/atoms/Button';
import { CharCounter } from '@/components/atoms/CharCounter';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { FormField } from '@/components/molecules/FormField';
import { useUpdateProfile } from './useUpdateProfile';

// ---- error helpers --------------------------------------------------------

type Field = 'displayName' | 'bio';

interface FieldErrors {
  form?: string;
  displayName?: string;
  bio?: string;
}

/** Mapea errores de la API a textos propios en inglés. La UI nunca muestra el `message` de la API. */
function apiErrorToFields(error: unknown): FieldErrors {
  if (!error || typeof error !== 'object') {
    return { form: 'Something went wrong. Please try again.' };
  }
  const e = error as Record<string, unknown>;
  if (e.code === 'VALIDATION_ERROR' && e.fields && typeof e.fields === 'object') {
    const fields = e.fields as Record<string, unknown>;
    const result: FieldErrors = {};
    if ('displayName' in fields) result.displayName = 'Enter your name (1–50 characters).';
    if ('bio' in fields) result.bio = 'Bio can be at most 160 characters.';
    if (!result.displayName && !result.bio) result.form = 'Something went wrong. Please try again.';
    return result;
  }
  return { form: 'Something went wrong. Please try again.' };
}

// ---- component ------------------------------------------------------------

export interface EditProfileDialogProps {
  username: string;
  /** Valores actuales del perfil para pre-rellenar el formulario. */
  initialDisplayName: string;
  initialBio: string;
}

/**
 * Modal de edición del perfil propio.
 *
 * - Pantalla completa en mobile, centrado en desktop (`sm:`).
 * - Mutación `PATCH /api/users/me` con actualización optimista y rollback.
 * - Error 400: mantiene el diálogo abierto con mensaje en inglés.
 * - `data-testid="edit-profile-button"` en el trigger.
 */
export function EditProfileDialog({
  username,
  initialDisplayName,
  initialBio,
}: EditProfileDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mutation = useUpdateProfile(username);

  // Formulario controlado local — se reinicia cada vez que se abre.
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [bio, setBio] = useState(initialBio);
  const [errors, setErrors] = useState<FieldErrors>({});

  /** Abre el diálogo y sincroniza los valores con los actuales del perfil. */
  function openDialog() {
    setDisplayName(initialDisplayName);
    setBio(initialBio);
    setErrors({});
    mutation.reset();
    dialogRef.current?.showModal();
  }

  /** Cierra el diálogo y cancela cualquier mutación pendiente (no revierte: ya se aplicó el optimista). */
  function closeDialog() {
    dialogRef.current?.close();
  }

  // Cerrar con Escape (el `<dialog>` nativo ya lo hace, pero reseteamos el estado).
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    const onClose = () => {
      setErrors({});
    };
    el.addEventListener('close', onClose);
    return () => el.removeEventListener('close', onClose);
  }, []);

  // Cierre al hacer click en el backdrop (fuera del panel).
  function onBackdropClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) closeDialog();
  }

  // ---- validación local --------------------------------------------------

  function validate(): FieldErrors {
    const result: FieldErrors = {};
    const trimmedName = displayName.trim();
    if (trimmedName.length === 0) result.displayName = 'Name is required.';
    else if (trimmedName.length > LIMITS.displayNameMaxLength)
      result.displayName = `Name can be at most ${LIMITS.displayNameMaxLength} characters.`;
    if (bio.trim().length > LIMITS.bioMaxLength)
      result.bio = `Bio can be at most ${LIMITS.bioMaxLength} characters.`;
    return result;
  }

  // ---- submit ------------------------------------------------------------

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local = validate();
    if (Object.keys(local).length > 0) {
      setErrors(local);
      return;
    }
    setErrors({});
    try {
      await mutation.mutateAsync({ displayName: displayName.trim(), bio: bio.trim() });
      closeDialog();
    } catch (error) {
      setErrors(apiErrorToFields(error));
    }
  }

  // ---- field helpers ------------------------------------------------------

  function onFieldChange(setter: (v: string) => void, field: Field) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setter(event.target.value);
      setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));
    };
  }

  const bioRemaining = LIMITS.bioMaxLength - bio.length;
  const nameRemaining = LIMITS.displayNameMaxLength - displayName.trim().length;

  // ---- render -------------------------------------------------------------

  return (
    <>
      {/* Trigger */}
      <button
        type="button"
        data-testid="edit-profile-button"
        onClick={openDialog}
        className="hover:bg-hover px-4 border border-border focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:outline-offset-2 min-h-9 font-semibold text-sm transition-colors duration-150"
      >
        Edit profile
      </button>

      {/* Modal */}
      <dialog
        ref={dialogRef}
        onClick={onBackdropClick}
        aria-label="Edit profile"
        aria-modal="true"
        className={[
          // Pantalla completa en mobile, centrado en desktop.
          'fixed inset-0 m-0 h-full w-full max-h-full max-w-full',
          'sm:inset-auto sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:w-full sm:max-w-[480px]',
          // Fondo y borde.
          'bg-background text-foreground border-0 sm:border sm:border-border',
          // Eliminar estilos nativos del dialog.
          'p-0 overflow-hidden',
          // Backdrop oscuro.
          'backdrop:bg-black/50',
        ].join(' ')}
      >
        {/* Panel del diálogo */}
        <div className="flex flex-col h-full sm:h-auto overflow-y-auto">
          {/* Cabecera */}
          <div className="flex items-center justify-between gap-4 px-4 py-3 border-b border-border shrink-0">
            <button
              type="button"
              onClick={closeDialog}
              aria-label="Close"
              className="hover:bg-hover p-2 -ml-2 focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:outline-offset-2 transition-colors duration-150"
            >
              {/* × */}
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="square"
              >
                <path d="M4 4l12 12M16 4L4 16" />
              </svg>
            </button>
            <h2 className="font-bold font-stretch-expanded text-lg leading-tight tracking-[-0.01em] flex-1">
              Edit profile
            </h2>
            <Button
              type="submit"
              form="edit-profile-form"
              size="md"
              disabled={mutation.isPending}
              data-testid="edit-profile-submit"
            >
              {mutation.isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>

          {/* Formulario */}
          <form
            id="edit-profile-form"
            noValidate
            onSubmit={onSubmit}
            className="flex flex-col gap-5 px-4 py-5 flex-1"
          >
            {errors.form && (
              <InlineAlert data-testid="edit-profile-form-error">{errors.form}</InlineAlert>
            )}

            {/* Nombre */}
            <div className="flex flex-col gap-1.5">
              <FormField
                id="edit-display-name"
                data-testid="edit-display-name"
                label="Name"
                autoComplete="name"
                maxLength={LIMITS.displayNameMaxLength}
                value={displayName}
                onChange={onFieldChange(setDisplayName, 'displayName')}
                error={errors.displayName}
              />
              <div className="flex justify-end">
                <CharCounter remaining={nameRemaining} data-testid="edit-display-name-counter" />
              </div>
            </div>

            {/* Bio — textarea: FormField solo acepta <input>, lo montamos a mano. */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-bio" className="text-sm font-semibold text-foreground">
                Bio
              </label>
              <textarea
                id="edit-bio"
                data-testid="edit-bio"
                aria-invalid={errors.bio ? true : undefined}
                aria-describedby={errors.bio ? 'edit-bio-error' : undefined}
                rows={3}
                maxLength={LIMITS.bioMaxLength + 20 /* superar da error local, no cortar */}
                value={bio}
                onChange={onFieldChange(setBio, 'bio')}
                className={[
                  'w-full border bg-background px-3 py-2 text-base text-foreground resize-y min-h-20',
                  'placeholder:text-muted focus:outline-none',
                  'transition-[border-color,box-shadow] duration-150 ease-out',
                  errors.bio
                    ? 'border-danger shadow-[inset_0_0_0_1px_var(--danger)]'
                    : 'border-field focus:border-accent-ink focus:shadow-[inset_0_0_0_1px_var(--accent-ink)]',
                ].join(' ')}
                placeholder="Tell the world about yourself"
              />
              {errors.bio && (
                <p
                  id="edit-bio-error"
                  data-testid="edit-bio-error"
                  className="text-sm text-danger"
                >
                  {errors.bio}
                </p>
              )}
              <div className="flex justify-end">
                <CharCounter remaining={bioRemaining} data-testid="edit-bio-counter" />
              </div>
            </div>
          </form>
        </div>
      </dialog>
    </>
  );
}
