import { clsx } from 'clsx';
import type { InputHTMLAttributes } from 'react';

export interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Marca el campo como inválido (filete `danger` y `aria-invalid`). */
  invalid?: boolean;
}

/** Campo de texto de una línea, rectangular, alto táctil de 48px. El foco engrosa el filete. */
export function TextInput({ invalid = false, className, ...props }: TextInputProps) {
  return (
    <input
      aria-invalid={invalid || undefined}
      className={clsx(
        'min-h-12 w-full border bg-background px-3 text-base text-foreground',
        'placeholder:text-muted focus:outline-none',
        'transition-[border-color,box-shadow] duration-150 ease-out',
        invalid
          ? 'border-danger shadow-[inset_0_0_0_1px_var(--danger)]'
          : 'border-field focus:border-accent-ink focus:shadow-[inset_0_0_0_1px_var(--accent-ink)]',
        className,
      )}
      {...props}
    />
  );
}
