'use client';

import { LIMITS } from '@tc/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Avatar } from '@/components/atoms/Avatar';
import { Button } from '@/components/atoms/Button';
import { CharCounter } from '@/components/atoms/CharCounter';
import { InlineAlert } from '@/components/atoms/InlineAlert';
import { FormField } from '@/components/molecules/FormField';
import { uploadAvatar } from './profiles-api';
import { useUpdateProfile } from './useUpdateProfile';

// ---- error helpers --------------------------------------------------------

type Field = 'displayName' | 'bio';

interface FieldErrors {
  form?: string;
  displayName?: string;
  bio?: string;
}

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

/** Mensaje en inglés para un error de la subida del avatar, según el `code` de la API. */
function avatarErrorMessage(error: unknown): string {
  const code = error && typeof error === 'object' ? (error as { code?: unknown }).code : undefined;
  if (code === 'IMAGE_TOO_LARGE') return 'Image must be under 5 MB.';
  if (code === 'INVALID_IMAGE') return 'Choose a JPEG, PNG, GIF or WebP image.';
  return 'Could not upload your photo. Please try again.';
}

const ACCEPTED_TYPES: readonly string[] = LIMITS.imageMimeTypes;

// ---- component ------------------------------------------------------------

export interface EditProfileDialogProps {
  username: string;
  initialDisplayName: string;
  initialBio: string;
  initialAvatarUrl?: string | null;
  userId: string;
}

export function EditProfileDialog({
  username,
  initialDisplayName,
  initialBio,
  initialAvatarUrl,
  userId,
}: EditProfileDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const mutation = useUpdateProfile(username);
  const queryClient = useQueryClient();
  const router = useRouter();

  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [bio, setBio] = useState(initialBio);
  const [errors, setErrors] = useState<FieldErrors>({});

  // Avatar local: archivo elegido + preview URL.
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  function openDialog() {
    setDisplayName(initialDisplayName);
    setBio(initialBio);
    setErrors({});
    setAvatarFile(null);
    setAvatarPreview(null);
    setAvatarError(null);
    mutation.reset();
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    const onClose = () => setErrors({});
    el.addEventListener('close', onClose);
    return () => el.removeEventListener('close', onClose);
  }, []);

  // Libera el object URL cuando cambia o al desmontar.
  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  function onBackdropClick(event: React.MouseEvent<HTMLDialogElement>) {
    if (event.target === dialogRef.current) closeDialog();
  }

  // ---- avatar picker ------------------------------------------------------

  function onAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    // Permite volver a elegir el mismo archivo (el navegador no dispara `change` si no cambia).
    event.target.value = '';

    // Los mismos tipos y tamaño que valida la API, para avisar antes de subir.
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setAvatarError('Choose a JPEG, PNG, GIF or WebP image.');
      return;
    }
    if (file.size > LIMITS.imageMaxBytes) {
      setAvatarError('Image must be under 5 MB.');
      return;
    }
    setAvatarError(null);
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  /**
   * Sube la foto elegida, si hay. Al subirla se descarta el archivo pendiente (la vista previa
   * queda): si después falla el guardado del texto, reintentar no la vuelve a subir.
   */
  async function saveAvatar(): Promise<boolean> {
    if (!avatarFile) return true;
    setAvatarUploading(true);
    try {
      await uploadAvatar(avatarFile);
      setAvatarFile(null);
      // La foto aparece en el perfil, los posts y las listas: se refresca todo lo que está a la vista.
      void queryClient.invalidateQueries();
      return true;
    } catch (error) {
      setAvatarError(avatarErrorMessage(error));
      return false;
    } finally {
      setAvatarUploading(false);
    }
  }

  // ---- validation ---------------------------------------------------------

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

  // ---- submit -------------------------------------------------------------

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const local = validate();
    if (Object.keys(local).length > 0) {
      setErrors(local);
      return;
    }
    setErrors({});

    // Sube el avatar primero si hay uno nuevo; aborta si falla.
    const avatarOk = await saveAvatar();
    if (!avatarOk) return;

    try {
      await mutation.mutateAsync({ displayName: displayName.trim(), bio: bio.trim() });
      closeDialog();
      // La cabecera del perfil se renderiza en el servidor: se vuelve a pedir con los datos nuevos.
      router.refresh();
    } catch (error) {
      setErrors(apiErrorToFields(error));
    }
  }

  function onFieldChange(setter: (v: string) => void, field: Field) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setter(event.target.value);
      setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));
    };
  }

  const bioRemaining = LIMITS.bioMaxLength - bio.length;
  const nameRemaining = LIMITS.displayNameMaxLength - displayName.trim().length;
  const isPending = mutation.isPending || avatarUploading;

  // ---- render -------------------------------------------------------------

  return (
    <>
      <button
        type="button"
        data-testid="edit-profile-button"
        onClick={openDialog}
        className="hover:bg-hover px-4 border border-border focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:outline-offset-2 min-h-9 font-semibold text-sm transition-colors duration-150"
      >
        Edit profile
      </button>

      <dialog
        ref={dialogRef}
        onClick={onBackdropClick}
        aria-label="Edit profile"
        aria-modal="true"
        className={[
          // Pantalla completa en mobile, centrado en desktop.
          'fixed inset-0 m-0 h-full w-full max-h-full max-w-full',
          'sm:inset-0 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:w-full sm:max-w-[480px]',
          'bg-background text-foreground border-0 sm:border sm:border-border',
          'p-0 overflow-hidden',
          'backdrop:bg-black/50',
        ].join(' ')}
      >
        <div className="flex flex-col h-full sm:h-auto overflow-y-auto">
          {/* Cabecera */}
          <div className="flex justify-between items-center gap-4 px-4 py-3 border-border border-b shrink-0">
            <button
              type="button"
              onClick={closeDialog}
              aria-label="Close"
              className="hover:bg-hover -ml-2 p-2 focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:outline-offset-2 transition-colors duration-150"
            >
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
            <h2 className="flex-1 font-bold font-stretch-expanded text-lg leading-tight tracking-[-0.01em]">
              Edit profile
            </h2>
            <Button
              type="submit"
              form="edit-profile-form"
              size="md"
              disabled={isPending}
              data-testid="edit-profile-submit"
            >
              {isPending ? 'Saving…' : 'Save'}
            </Button>
          </div>

          {/* Formulario */}
          <form
            id="edit-profile-form"
            noValidate
            onSubmit={onSubmit}
            className="flex flex-col flex-1 gap-5 px-4 py-5"
          >
            {errors.form && (
              <InlineAlert data-testid="edit-profile-form-error">{errors.form}</InlineAlert>
            )}

            {/* Avatar */}
            <div className="flex flex-col gap-3">
              <span className="font-semibold text-foreground text-sm">Photo</span>
              <div className="flex items-center gap-4">
                <Avatar
                  id={userId}
                  name={displayName || initialDisplayName}
                  size="lg"
                  avatarUrl={avatarPreview ?? initialAvatarUrl}
                />
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    data-testid="avatar-upload-button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="hover:bg-hover px-3 border border-border focus-visible:outline-2 focus-visible:outline-accent-ink focus-visible:outline-offset-2 min-h-9 font-semibold text-sm text-left transition-colors duration-150"
                  >
                    {avatarPreview ? 'Change photo' : 'Upload photo'}
                  </button>
                  <span className="text-muted text-xs">JPEG, PNG, GIF or WebP · max 5 MB</span>
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept={LIMITS.imageMimeTypes.join(',')}
                  data-testid="avatar-input"
                  tabIndex={-1}
                  className="sr-only"
                  aria-label="Upload avatar"
                  onChange={onAvatarChange}
                />
              </div>
              {avatarError && <InlineAlert data-testid="avatar-error">{avatarError}</InlineAlert>}
            </div>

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

            {/* Bio */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="edit-bio" className="font-semibold text-foreground text-sm">
                Bio
              </label>
              <textarea
                id="edit-bio"
                data-testid="edit-bio"
                aria-invalid={errors.bio ? true : undefined}
                aria-describedby={errors.bio ? 'edit-bio-error' : undefined}
                rows={3}
                maxLength={LIMITS.bioMaxLength + 20}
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
                <p id="edit-bio-error" data-testid="edit-bio-error" className="text-danger text-sm">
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
