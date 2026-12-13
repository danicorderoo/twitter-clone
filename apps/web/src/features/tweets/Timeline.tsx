'use client';

import Link from 'next/link';
import { api } from '@/lib/api/client';
import { TIMELINE_KEY, type TweetPage } from './timeline-cache';
import { FeedEmpty, TweetFeed } from './TweetFeed';

async function fetchTimelinePage(cursor: string | null): Promise<TweetPage> {
  const { data, error } = await api.GET('/api/timeline', {
    params: { query: cursor ? { cursor } : {} },
  });
  if (error) throw error;
  return data;
}

/** Timeline cronológico ("Following"): mis posts y los de las cuentas que sigo. */
export function Timeline() {
  return (
    <TweetFeed
      queryKey={TIMELINE_KEY}
      fetchPage={fetchTimelinePage}
      testIdPrefix="timeline"
      label="Timeline"
      heading="Your timeline"
      errorText="Couldn't load your timeline."
      empty={
        <FeedEmpty title="Your timeline is empty">
          <p className="max-w-[44ch] text-base text-muted">
            Write your first post above, or follow people to see what they&apos;re sharing.
          </p>
          <Link
            href="/search"
            className="mt-2 inline-flex min-h-11 items-center bg-foreground px-4 text-base font-semibold text-background transition-colors duration-150 hover:bg-foreground/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink sm:min-h-9"
          >
            Find people to follow
          </Link>
        </FeedEmpty>
      }
    />
  );
}
