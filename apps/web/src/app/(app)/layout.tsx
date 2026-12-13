import type { ReactNode } from 'react';
import { AppShell } from '@/components/templates/AppShell';
import { AppNav } from '@/features/navigation/AppNav';
import { AsideSearch } from '@/features/search/AsideSearch';

/**
 * Pantallas con sesión: navegación (inferior en mobile, lateral desde `sm:`) y búsqueda a la
 * derecha (`lg:`). Ambas persisten entre navegaciones y se prerenderizan completas.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell nav={<AppNav />} aside={<AsideSearch />}>
      {children}
    </AppShell>
  );
}
