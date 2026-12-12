import { clsx } from 'clsx';
import type { ButtonHTMLAttributes } from 'react';

type Variant = 'primary' | 'contrast' | 'outline' | 'danger';
type Size = 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `primary`: plano ultramar. `contrast`: tinta sobre papel. `outline`: secundaria con filete. `danger`: acción destructiva confirmada. */
  variant?: Variant;
  /** `md`: 36px desde `sm:` (44px táctil en mobile). `lg`: 48px siempre. */
  size?: Size;
  fullWidth?: boolean;
}

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  contrast: 'bg-foreground text-background hover:bg-foreground/85',
  outline: 'border border-foreground text-foreground hover:bg-hover',
  danger: 'bg-danger text-on-accent hover:bg-danger/85',
};

const sizes: Record<Size, string> = {
  md: 'min-h-11 px-4 sm:min-h-9',
  lg: 'min-h-12 px-6',
};

/** Botón rectangular de esquinas rectas (mundo de grilla). Se hunde apenas al presionar. */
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
        'inline-flex items-center justify-center text-base font-semibold tracking-[0.01em]',
        'transition-[background-color,transform] duration-150 ease-out active:scale-[0.985]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink',
        'disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100',
        variants[variant],
        sizes[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    />
  );
}
