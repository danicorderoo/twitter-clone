import { z } from 'zod';

/** Límites de dominio compartidos por la API (validación) y la web (UI y formularios). */
export const LIMITS = {
  tweetMaxLength: 280,
  bioMaxLength: 160,
  displayNameMaxLength: 50,
  usernameMin: 3,
  usernameMax: 15,
  passwordMin: 8,
  passwordMax: 72,
  searchMinLength: 1,
  pageSize: 20,
  imageMaxBytes: 5 * 1024 * 1024,
  imageMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const,
} as const;

export const usernameSchema = z
  .string()
  .trim()
  .min(LIMITS.usernameMin)
  .max(LIMITS.usernameMax)
  .regex(/^[a-zA-Z0-9_]+$/, 'Solo letras, números y guion bajo');

export const emailSchema = z.string().trim().toLowerCase().email();

export const displayNameSchema = z.string().trim().min(1).max(LIMITS.displayNameMaxLength);

export const passwordSchema = z.string().min(LIMITS.passwordMin).max(LIMITS.passwordMax);

export const tweetContentSchema = z.string().trim().min(1).max(LIMITS.tweetMaxLength);

export const bioSchema = z.string().trim().max(LIMITS.bioMaxLength);

/** Respuesta paginada por cursor. El cursor es opaco para el cliente. */
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
