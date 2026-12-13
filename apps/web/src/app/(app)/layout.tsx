import type { ReactNode } from 'react';
import { AppShell } from '@/components/templates/AppShell';
import { ComposeProvider } from '@/features/tweets/ComposeProvider';
import { LiveEventsProvider } from '@/features/live/LiveEventsProvider';
import { AppNav } from '@/features/navigation/AppNav';
import { ShortcutsProvider } from '@/features/navigation/shortcuts';
import { AsideSearch } from '@/features/search/AsideSearch';
import { WhoToFollow } from '@/features/social/WhoToFollow';
import { TrendingPosts } from '@/features/tweets/TrendingPosts';

/**
 * Pantallas con sesión: navegación (inferior en mobile, lateral desde `sm:`) y, a la derecha
 * (`lg:`), la búsqueda, los posts virales y las sugerencias de cuentas para seguir. Los atajos de teclado valen en
 * todas. Ambas persisten entre navegaciones y se prerenderizan completas. Una sola conexión de
 * eventos en vivo (SSE) por pestaña, abierta mientras se navega entre estas pantallas.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <LiveEventsProvider>
      <ShortcutsProvider>
        <ComposeProvider>
          <AppShell
            nav={<AppNav />}
            aside={
              <>
                <AsideSearch />
                <TrendingPosts />
                <WhoToFollow />
              </>
            }
          >
            {children}
          </AppShell>
        </ComposeProvider>
      </ShortcutsProvider>
    </LiveEventsProvider>
  );
}
