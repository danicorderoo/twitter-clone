import { clsx } from 'clsx';
import Image from 'next/image';
import type { CSSProperties } from 'react';
import { avatarHue, initials } from '@/lib/format';

export interface AvatarProps {
  /** Id del usuario: fija el color del placeholder. */
  id: string;
  /** Nombre visible: de él salen las iniciales del placeholder. */
  name: string;
  /** `sm`: 32px (listas compactas). `md`: 40px (posts). `lg`: 64px (perfil). */
  size?: 'sm' | 'md' | 'lg';
  /** URL del avatar subido; si no hay, se muestra el placeholder con iniciales. */
  avatarUrl?: string | null;
  className?: string;
}

const sizeMap = {
  sm: { className: 'size-8 text-xs', px: 32 },
  md: { className: 'size-10 text-sm', px: 40 },
  lg: { className: 'size-16 text-xl', px: 64 },
};

/**
 * Avatar: la foto subida si existe, o un placeholder con iniciales sobre un color derivado del id.
 * Es decorativo en los dos casos (`alt=""` / `aria-hidden`): en todos los usos el nombre está
 * escrito al lado, y anunciarlo dos veces solo agrega ruido al lector de pantalla.
 */
export function Avatar({ id, name, size = 'md', avatarUrl, className }: AvatarProps) {
  const { className: sizeClass, px } = sizeMap[size];

  if (avatarUrl) {
    return (
      <span
        aria-hidden="true"
        data-testid="avatar-image"
        className={clsx('inline-block overflow-hidden shrink-0 bg-hover', sizeClass, className)}
      >
        <Image
          src={avatarUrl}
          alt=""
          width={px}
          height={px}
          unoptimized
          className="size-full object-cover"
        />
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      style={{ '--avatar-hue': avatarHue(id) } as CSSProperties}
      className={clsx(
        'inline-flex justify-center items-center font-bold text-on-accent select-none avatar-tint shrink-0',
        sizeClass,
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}
