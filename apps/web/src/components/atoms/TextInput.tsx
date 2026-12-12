import { clsx } from 'clsx';
import type { InputHTMLAttributes } from 'react';

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Marca el campo como inválido (borde `danger` y `aria-invalid`). */
  invalid?: boolean;
}

/** Campo de texto de una línea. Alto táctil de 48px. */
export function TextInput({ invalid = false, className, ...props }: TextInputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={clsx(
        'min-h-12 w-full rounded-md border bg-background px-3 text-base text-foreground',
        'placeholder:text-muted focus:ring-2 focus:outline-none',
        invalid
          ? 'border-danger focus:ring-danger/30'
          : 'border-muted/40 focus:border-accent focus:ring-accent/30',
        className,
      )}
      {...props}
    />
  );
}
