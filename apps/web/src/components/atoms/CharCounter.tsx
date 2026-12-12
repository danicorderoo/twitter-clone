import { clsx } from 'clsx';

export interface CharCounterProps {
  /** Caracteres restantes; negativo si se pasó del límite. */
  remaining: number;
  /** Desde cuántos restantes avisa (cambia de color). */
  warnAt?: number;
  'data-testid'?: string;
}

/** Caracteres restantes de un texto con límite. Avisa al acercarse y marca en `danger` al pasarse. */
export function CharCounter({ remaining, warnAt = 20, 'data-testid': testId }: CharCounterProps) {
  return (
    <span
      data-testid={testId}
      aria-live="polite"
      aria-label={
        remaining < 0 ? `${-remaining} characters over the limit` : `${remaining} characters left`
      }
      className={clsx(
        'text-sm font-semibold tabular-nums',
        remaining < 0 ? 'text-danger' : remaining <= warnAt ? 'text-accent-ink' : 'text-muted',
      )}
    >
      {remaining}
    </span>
  );
}
