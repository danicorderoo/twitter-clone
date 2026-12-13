'use client';

import { Bell, House, LogOut, Search, User } from 'lucide-react';
import { navItemClass } from '@/components/molecules/NavItem';
import { PrimaryNav } from '@/components/organisms/PrimaryNav';
import { useCurrentUser } from '@/features/auth/useCurrentUser';
import { useLogout } from '@/features/auth/useLogout';
import { useUnreadCount } from '@/features/notifications/useUnreadCount';
import { ComposeDialog } from '@/features/tweets/ComposeDialog';
import { useClientPathname } from '@/lib/client-pathname';

/** `true` si la ruta actual es `path` o una subruta (el perfil incluye sus listas de seguidores). */
function isWithin(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

/**
 * Navegación principal conectada: marca la sección actual, enlaza al perfil propio y cierra sesión.
 * Se prerenderiza completa; la marca de sección activa aparece al hidratar (`useClientPathname`).
 */
export function AppNav() {
  const { pathname, probe } = useClientPathname();
  return (
    <>
      {probe}
      <NavView pathname={pathname} />
    </>
  );
}

function NavView({ pathname }: { pathname: string | null }) {
  const { data: me } = useCurrentUser();
  const logout = useLogout();
  const unread = useUnreadCount();
  const profilePath = me ? `/${me.username}` : undefined;

  return (
    <PrimaryNav
      items={[
        {
          label: 'Home',
          icon: House,
          href: '/home',
          active: pathname === '/home',
          'data-testid': 'nav-home',
        },
        {
          label: 'Search',
          icon: Search,
          href: '/search',
          active: pathname === '/search',
          'data-testid': 'nav-search',
        },
        {
          label: 'Notifications',
          icon: Bell,
          href: '/notifications',
          active: pathname === '/notifications',
          badge: unread.data?.count,
          'data-testid': 'nav-notifications',
        },
        {
          label: 'Profile',
          icon: User,
          href: profilePath,
          active: pathname !== null && profilePath !== undefined && isWithin(pathname, profilePath),
          'data-testid': 'nav-profile',
        },
      ]}
      action={<ComposeDialog />}
      footer={
        <button
          type="button"
          data-testid="nav-logout-button"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
          className={navItemClass()}
        >
          <LogOut aria-hidden="true" size={26} strokeWidth={1.75} className="shrink-0" />
          <span className="sr-only text-xl tracking-[-0.01em] font-stretch-expanded lg:not-sr-only">
            Log out
          </span>
        </button>
      }
    />
  );
}
