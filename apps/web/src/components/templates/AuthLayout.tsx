import type { ReactNode } from 'react';
import { Logo } from '@/components/atoms/Logo';
import { PulseField } from '@/components/atoms/PulseField';

export interface AuthLayoutProps {
  title: string;
  children: ReactNode;
  /** Pie, p. ej. el enlace para cambiar entre login y registro. */
  footer?: ReactNode;
}

/**
 * Pantallas de acceso. Un plano ultramar con la grilla de construcción a la vista y el logotipo
 * armado en celdas (banda superior en mobile, columna fija desde `lg:`); sus celdas laten al azar
 * (PulseField). El formulario va sobre papel liso, con columnas, márgenes y ritmo en celdas (`--cell`).
 */
export function AuthLayout({ title, children, footer }: AuthLayoutProps) {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[calc(var(--cell)*24)_minmax(0,1fr)]">
      <div className="auth-plane construction-grid relative flex flex-col justify-between gap-(--cell) bg-accent text-on-accent lg:sticky lg:top-0 lg:h-dvh">
        <PulseField />
        <p className="relative max-w-[22ch] text-base leading-[calc(var(--cell)*1.5)] font-medium text-balance lg:text-xl lg:leading-[calc(var(--cell)*1.25)]">
          Posts from the tech community, as they happen.
        </p>
        <Logo variant="wordmark" animated className="logotype relative self-start" />
      </div>

      {/* Desde lg el formulario queda centrado en el espacio libre (antes colgaba de la esquina
          superior izquierda de la grilla y en pantallas anchas se veía corrido). El padding sigue
          siendo el margen mínimo cuando no sobra lugar. */}
      <div className="flex justify-center px-4 py-10 sm:px-8 sm:py-16 lg:items-center lg:p-[calc(var(--cell)*4)]">
        <div className="w-full max-w-sm lg:w-[calc(var(--cell)*20)] lg:max-w-full">
          <h1 className="mb-8 text-display font-bold tracking-[-0.02em] text-balance font-stretch-expanded lg:mb-(--cell) lg:text-[calc(var(--cell)*1.75)] lg:leading-[calc(var(--cell)*2)]">
            {title}
          </h1>
          {children}
          {footer && (
            <p className="mt-10 border-t border-border pt-6 text-base text-muted lg:mt-(--cell) lg:pt-(--cell)">
              {footer}
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
