import type { Metadata } from 'next';
import { ComposeTweet } from '@/features/tweets/ComposeTweet';
import { Timeline } from '@/features/tweets/Timeline';

export const metadata: Metadata = { title: 'Home' };

export default function HomePage() {
  return (
    <>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-2">
        <h1 className="text-xl font-bold tracking-[-0.01em] font-stretch-expanded">Home</h1>
      </header>
      <ComposeTweet />
      <Timeline />
    </>
  );
}
