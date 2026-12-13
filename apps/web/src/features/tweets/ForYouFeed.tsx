'use client';

import { api } from '@/lib/api/client';
import { FOR_YOU_KEY, type TweetPage } from './timeline-cache';
import { FeedEmpty, TweetFeed } from './TweetFeed';

async function fetchForYouPage(cursor: string | null): Promise<TweetPage> {
  const { data, error } = await api.GET('/api/feed/for-you', {
    params: { query: cursor ? { cursor } : {} },
  });
  if (error) throw error;
  return data;
}

/** "For you": posts de los últimos 7 días de toda Pulse, por likes y antigüedad. */
export function ForYouFeed() {
  return (
    <TweetFeed
      queryKey={FOR_YOU_KEY}
      fetchPage={fetchForYouPage}
      testIdPrefix="for-you"
      label="For you"
      heading="Posts for you"
      errorText="Couldn't load posts for you."
      empty={
        <FeedEmpty title="Nothing here yet">
          <p className="max-w-[44ch] text-base text-muted">
            Posts from across Pulse in the last week show up here. Write the first one above.
          </p>
        </FeedEmpty>
      }
    />
  );
}
