'use client';

import { countChars, LIMITS } from '@tc/shared';
import { useEffect, useRef, useState } from 'react';
import { TweetComposer } from '@/components/organisms/TweetComposer';
import { useCurrentUser } from '@/features/auth/useCurrentUser';
import type { Tweet } from './timeline-cache';
import { useCreateTweet } from './useTweetMutations';

export interface ComposeTweetProps {
  autoFocus?: boolean;
  /** Se llama cuando la API confirmó el post (p. ej. para cerrar el modal). */
  onPosted?: () => void;
  /** Responde a este post: "Post your reply" y "Reply". */
  replyTo?: Tweet;
}

interface PickedImage {
  file: File;
  /** URL local (`blob:`) para la vista previa y el post optimista. */
  url: string;
}

const IMAGE_RULES = 'Images must be JPEG, PNG, GIF or WebP, up to 5 MB.';

/** Mensaje propio para cada error de la API: la UI no muestra el `message` del servidor. */
function postErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
  if (code === 'IMAGE_TOO_LARGE' || code === 'INVALID_IMAGE') return IMAGE_RULES;
  return "Couldn't post. Try again.";
}

function isAllowedImage(file: File): boolean {
  return (
    (LIMITS.imageMimeTypes as readonly string[]).includes(file.type) &&
    file.size <= LIMITS.imageMaxBytes
  );
}

/**
 * Compositor conectado: cuenta caracteres como la API, adjunta una imagen opcional (con vista
 * previa) y publica de forma optimista. Con imagen, el texto puede quedar vacío.
 */
export function ComposeTweet({ autoFocus, onPosted, replyTo }: ComposeTweetProps = {}) {
  const [text, setText] = useState('');
  const [image, setImage] = useState<PickedImage | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const { data: me } = useCurrentUser();
  const create = useCreateTweet();

  // La URL local se libera al quitar la imagen, cuando la API confirma el post (el post optimista
  // la usa mientras tanto) o al desmontar con una imagen elegida sin publicar.
  const current = useRef<PickedImage | null>(null);
  useEffect(() => {
    current.current = image;
  }, [image]);
  useEffect(
    () => () => {
      if (current.current) URL.revokeObjectURL(current.current.url);
    },
    [],
  );

  const content = text.trim();
  const remaining = LIMITS.tweetMaxLength - countChars(content);
  const canSubmit = (content.length > 0 || image !== null) && remaining >= 0;

  const clearErrors = () => {
    setImageError(null);
    if (create.isError) create.reset();
  };

  const pickImage = (file: File) => {
    clearErrors();
    if (!isAllowedImage(file)) {
      setImageError(IMAGE_RULES);
      return;
    }
    setImage({ file, url: URL.createObjectURL(file) });
  };

  const submit = () => {
    const sent = image;
    setText('');
    setImage(null);
    create.mutate(
      { content, image: sent?.file, previewUrl: sent?.url, replyTo },
      {
        onSuccess: () => {
          if (sent) URL.revokeObjectURL(sent.url);
          onPosted?.();
        },
        // Si falla, vuelven el texto y la imagen para reintentar.
        onError: () => {
          setText(content);
          setImage(sent);
        },
      },
    );
  };

  const error = imageError ?? (create.isError ? postErrorMessage(create.error) : undefined);

  return (
    <TweetComposer
      value={text}
      onChange={(value) => {
        setText(value);
        clearErrors();
      }}
      onSubmit={submit}
      remaining={remaining}
      canSubmit={canSubmit}
      author={me}
      autoFocus={autoFocus}
      error={error}
      imagePreviewUrl={image?.url}
      onPickImage={pickImage}
      placeholder={replyTo ? 'Post your reply' : undefined}
      submitLabel={replyTo ? 'Reply' : undefined}
      onRemoveImage={() => {
        clearErrors();
        if (image) URL.revokeObjectURL(image.url);
        setImage(null);
      }}
    />
  );
}
