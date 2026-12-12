import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import { avatarHue, initials } from '@/lib/format';

export interface AvatarProps {
  /** Id del usuario: fija el color, igual en todas las pantallas. */
  id: string;
  /** Nombre visible: de él salen las iniciales. */
  name: string;
  /** `md`: 40px (posts). `lg`: 64px (perfil). */
  size?: 'md' | 'lg';
  className?: string;
}

/** Avatar placeholder: celda cuadrada con iniciales sobre un color derivado del id. */
export function Avatar({ id, name, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      style={{ '--avatar-hue': avatarHue(id) } as CSSProperties}
      className={clsx(
        'avatar-tint inline-flex shrink-0 items-center justify-center font-bold text-on-accent select-none',
        size === 'md' ? 'size-10 text-sm' : 'size-16 text-xl',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
