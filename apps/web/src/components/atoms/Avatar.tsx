import { clsx } from 'clsx';
import type { CSSProperties } from 'react';
import { avatarHue, initials } from '@/lib/format';

export interface AvatarProps {
  /** Id del usuario: fija el color, igual en todas las pantallas. */
  id: string;
  /** Nombre visible: de él salen las iniciales. */
  name: string;
  /** `sm`: 32px (listas compactas). `md`: 40px (posts). `lg`: 64px (perfil). */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/** Avatar placeholder: celda cuadrada con iniciales sobre un color derivado del id. */
export function Avatar({ id, name, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      style={{ '--avatar-hue': avatarHue(id) } as CSSProperties}
      className={clsx(
        'inline-flex justify-center items-center font-bold text-on-accent select-none avatar-tint shrink-0',
        size === 'sm' ? 'size-8 text-xs' : size === 'md' ? 'size-10 text-sm' : 'size-16 text-xl',
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
