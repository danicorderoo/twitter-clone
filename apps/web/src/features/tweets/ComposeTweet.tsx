'use client';

import { countChars, LIMITS } from '@tc/shared';
import { useState } from 'react';
import { TweetComposer } from '@/components/organisms/TweetComposer';
import { useCurrentUser } from '@/features/auth/useCurrentUser';
import { useCreateTweet } from './useTweetMutations';

/** Compositor conectado: cuenta caracteres como la API y publica de forma optimista. */
export function ComposeTweet() {
  const [text, setText] = useState('');
  const { data: me } = useCurrentUser();
  const create = useCreateTweet();

  const content = text.trim();
  const remaining = LIMITS.tweetMaxLength - countChars(content);
  const canSubmit = content.length > 0 && remaining >= 0;

  const submit = () => {
    setText('');
    create.mutate(content, { onError: () => setText(content) });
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
      error={create.isError ? "Couldn't post. Try again." : undefined}
    />
  );
}
