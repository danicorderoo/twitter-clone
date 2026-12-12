import type { Metadata } from 'next';
import { AppShell } from '@/components/templates/AppShell';
import { LogoutButton } from '@/features/auth/LogoutButton';
import { ComposeTweet } from '@/features/tweets/ComposeTweet';
import { Timeline } from '@/features/tweets/Timeline';

export const metadata: Metadata = { title: 'Home' };

// El logout vive en el encabezado hasta que exista la navegación (spec 03/04).
export default function HomePage() {
  return (
    <AppShell>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-2">
        <h1 className="text-xl font-bold tracking-[-0.01em] font-stretch-expanded">Home</h1>
        <LogoutButton />
      </header>
      <ComposeTweet />
      <Timeline />
    </AppShell>
  );
}
