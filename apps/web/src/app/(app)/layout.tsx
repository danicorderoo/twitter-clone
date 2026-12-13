import type { ReactNode } from 'react';
import { AppShell } from '@/components/templates/AppShell';
import { AppNav } from '@/features/navigation/AppNav';
import { AsideSearch } from '@/features/search/AsideSearch';
import { WhoToFollow } from '@/features/social/WhoToFollow';

/**
 * Pantallas con sesión: navegación (inferior en mobile, lateral desde `sm:`) y, a la derecha
 * (`lg:`), la búsqueda y las sugerencias de cuentas para seguir. Ambas persisten entre navegaciones y se prerenderizan completas.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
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
  );
}
