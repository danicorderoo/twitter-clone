import type { ReactNode } from 'react';

export interface InlineAlertProps {
  children: ReactNode;
  'data-testid'?: string;
}

/** Mensaje de error junto a un formulario o sección. Se anuncia a lectores de pantalla. */
export function InlineAlert({ children, 'data-testid': testId }: InlineAlertProps) {
  return (
    <div
      role="alert"
      data-testid={testId}
      className="rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-base text-danger"
    >
      {children}
    </div>
  );
}
