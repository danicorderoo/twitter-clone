'use client';

import { type CSSProperties } from 'react';

export interface PulsePixelProps {
  /** Tamaño del lado del pixel cuadrado. Default: 10px. */
  size?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * El pixel de Pulse: un cuadrado que late de gris a azul ultramar en loop continuo.
 * Pausa cuando `prefers-reduced-motion` está activo (queda en azul, sin animación).
 * Decorativo — aria-hidden.
 */
export function PulsePixel({ size = 10, className, style }: PulsePixelProps) {
  return (
    <span
      aria-hidden="true"
      className={['pulse-pixel', className].filter(Boolean).join(' ')}
      style={
        {
          display: 'inline-block',
          width: size,
          height: size,
          flexShrink: 0,
          ...style,
        } as CSSProperties
      }
    />
  );
}
