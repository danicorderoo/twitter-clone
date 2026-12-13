'use client';

import { countChars, LIMITS } from '@tc/shared';
import { useState } from 'react';
import { TweetComposer } from '@/components/organisms/TweetComposer';
import { useCurrentUser } from '@/features/auth/useCurrentUser';
import { useCreateTweet } from './useTweetMutations';

export interface ComposeTweetProps {
  autoFocus?: boolean;
  /** Se llama cuando la API confirmó el post (p. ej. para cerrar el modal). */
  onPosted?: () => void;
}

/** Compositor conectado: cuenta caracteres como la API y publica de forma optimista. */
export function ComposeTweet({ autoFocus, onPosted }: ComposeTweetProps = {}) {
  const [text, setText] = useState('');
  const { data: me } = useCurrentUser();
  const create = useCreateTweet();

  const content = text.trim();
  const remaining = LIMITS.tweetMaxLength - countChars(content);
  const canSubmit = content.length > 0 && remaining >= 0;

  const submit = () => {
    setText('');
    create.mutate(content, { onSuccess: onPosted, onError: () => setText(content) });
  };

  return (
    <TweetComposer
      value={text}
      onChange={(value) => {
        setText(value);
        if (create.isError) create.reset();
      }}
      onSubmit={submit}
      remaining={remaining}
      canSubmit={canSubmit}
      author={me}
      autoFocus={autoFocus}
      error={create.isError ? "Couldn't post. Try again." : undefined}
    />
  );
}
