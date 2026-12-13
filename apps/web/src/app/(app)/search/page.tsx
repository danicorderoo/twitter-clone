import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SearchPage } from '@/features/search/SearchPage';

export const metadata: Metadata = { title: 'Search / Pulse' };

export default function SearchRoute() {
  return (
    <>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-2">
        <h1 className="font-bold font-stretch-expanded text-xl tracking-[-0.01em]">Search</h1>
      </header>
      {/* SearchPage lee `?q=` (useSearchParams): con cacheComponents va dentro de un Suspense. */}
      <Suspense>
        <SearchPage />
      </Suspense>
    </>
  );
}
