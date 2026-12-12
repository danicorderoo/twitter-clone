import { clsx } from 'clsx';
import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'contrast' | 'outline';
type Size = 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary`: acción principal (accent). `contrast`: foreground sobre background. `outline`: secundaria. */
  variant?: Variant;
  /** `md`: 36px desde `sm:` (44px táctil en mobile). `lg`: 44px siempre. */
  size?: Size;
  fullWidth?: boolean;
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent/90',
  contrast: 'bg-foreground text-background hover:bg-foreground/90',
  outline: 'border border-border text-foreground hover:bg-hover',
};

const sizes: Record<Size, string> = {
  md: 'min-h-11 px-4 sm:min-h-9',
  lg: 'min-h-11 px-6',
};

/** Botón píldora en negrita. */
export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  type = 'button',
  className,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        'inline-flex items-center justify-center rounded-full text-base font-bold transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    />
  );
}
