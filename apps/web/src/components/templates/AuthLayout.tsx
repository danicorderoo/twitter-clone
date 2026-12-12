import type { ReactNode } from 'react';
import { Logo } from '@/components/atoms/Logo';

export interface AuthLayoutProps {
  title: string;
  children: ReactNode;
  /** Pie, p. ej. el enlace para cambiar entre login y registro. */
  footer?: ReactNode;
}

/**
 * Pantallas de acceso. Mobile: a pantalla completa con margen lateral.
 * Desde `sm:`: tarjeta centrada con borde.
 */
export function AuthLayout({ title, children, footer }: AuthLayoutProps) {
  return (
    <main className="flex min-h-dvh justify-center px-4 py-8 sm:items-center sm:py-12">
      <div className="w-full max-w-md sm:rounded-2xl sm:border sm:border-border sm:p-10">
        <Logo />
        <h1 className="mt-6 mb-8 text-display font-bold">{title}</h1>
        {children}
        {footer && <p className="mt-8 text-base text-muted">{footer}</p>}
      </div>
    </main>
  );
}
