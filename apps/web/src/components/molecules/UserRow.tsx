import Link from 'next/link';
import type { ReactNode } from 'react';
import { Avatar } from '@/components/atoms/Avatar';

export interface UserRowData {
  id: string;
  username: string;
  displayName: string;
  /** Foto subida; sin ella se muestran las iniciales. */
  avatarUrl?: string | null;
}

export interface UserRowProps {
  user: UserRowData;
  /** Acciones laterales (p. ej. el botón de follow); quedan fuera de los enlaces al perfil. */
  children?: ReactNode;
}

/** Fila de usuario para listas (seguidores, seguidos, búsqueda): avatar y datos enlazados al perfil. */
export function UserRow({ user, children }: UserRowProps) {
  const href = `/${user.username}`;
  return (
    <article
      data-testid="user-row"
      className="flex items-center gap-3 hover:bg-hover px-4 py-3 border-border border-b transition-colors duration-150"
    >
      <Avatar id={user.id} name={user.displayName} avatarUrl={user.avatarUrl} />
      <div className="flex-1 min-w-0">
        <Link
          href={href}
          className="block font-bold truncate hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
        >
          {user.displayName}
        </Link>
        <Link
          href={href}
          className="block text-muted truncate hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink"
        >
          @{user.username}
        </Link>
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </article>
  );
}
