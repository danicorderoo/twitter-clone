import type { ReactNode } from 'react';
import { AppShell } from '@/components/templates/AppShell';
import { AppNav } from '@/features/navigation/AppNav';
import { ShortcutsProvider } from '@/features/navigation/shortcuts';
import { AsideSearch } from '@/features/search/AsideSearch';
import { WhoToFollow } from '@/features/social/WhoToFollow';

/**
 * Pantallas con sesión: navegación (inferior en mobile, lateral desde `sm:`) y, a la derecha
 * (`lg:`), la búsqueda y las sugerencias de cuentas para seguir. Los atajos de teclado valen en
 * todas. Ambas persisten entre navegaciones y se prerenderizan completas.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <ShortcutsProvider>
      <AppShell
        nav={<AppNav />}
        aside={
          <>
            <AsideSearch />
            <WhoToFollow />
          </>
        }
      >
        {children}
      </AppShell>
    </ShortcutsProvider>
  );
}
