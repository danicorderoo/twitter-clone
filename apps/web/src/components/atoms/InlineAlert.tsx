'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';

export interface InlineAlertProps {
  children: ReactNode;
  'data-testid'?: string;
}

/**
 * Mensaje de error junto a un formulario o sección. Se anuncia a lectores de pantalla.
 * Aparece trazándose de izquierda a derecha, como una línea sobre la grilla.
 */
export function InlineAlert({ children, 'data-testid': testId }: InlineAlertProps) {
  return (
    <motion.div
      role="alert"
      data-testid={testId}
      initial={{ clipPath: 'inset(0 100% 0 0)' }}
      animate={{ clipPath: 'inset(0 0% 0 0)' }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
      className="border border-danger bg-danger/8 px-4 py-3 text-base font-medium text-danger"
    >
      {children}
    </motion.div>
  );
}
