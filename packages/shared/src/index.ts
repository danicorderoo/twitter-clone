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

/**
 * Usernames que coinciden con una ruta de la web o de la API: un perfil `/search` quedaría tapado
 * por la página de búsqueda. Se comparan en minúsculas (los usernames se guardan así).
 */
export const RESERVED_USERNAMES = [
  'home',
  'search',
  'login',
  'register',
  'logout',
  'settings',
  'explore',
  'notifications',
  'compose',
  'api',
  'me',
  'suggestions',
  'followers',
  'following',
] as const;

const reserved: ReadonlySet<string> = new Set(RESERVED_USERNAMES);

/** Si el username (sin distinguir mayúsculas ni espacios alrededor) está reservado. */
export function isReservedUsername(username: string): boolean {
  return reserved.has(username.trim().toLowerCase());
}

export const usernameSchema = z
  .string()
  .trim()
  .min(LIMITS.usernameMin)
  .max(LIMITS.usernameMax)
  .regex(/^[a-zA-Z0-9_]+$/, 'Solo letras, números y guion bajo')
  .refine((username) => !isReservedUsername(username), 'Username reservado');

export const emailSchema = z.string().trim().toLowerCase().email();

export const displayNameSchema = z.string().trim().min(1).max(LIMITS.displayNameMaxLength);

export const passwordSchema = z.string().min(LIMITS.passwordMin).max(LIMITS.passwordMax);

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

/**
 * Cuenta caracteres como los ve la persona usuaria (grafemas): un emoji, una bandera o una letra con
 * acento combinable cuentan como uno. Se usa igual en la API (validación) y en la web (contador).
 */
export function countChars(text: string): number {
  let count = 0;
  for (const _ of graphemes.segment(text)) count += 1;
  return count;
}

/** Contenido de un post: de 1 a 280 caracteres (grafemas) tras recortar espacios. */
export const tweetContentSchema = z
  .string()
  .trim()
  .min(1)
  .refine((text) => countChars(text) <= LIMITS.tweetMaxLength, {
    message: `Máximo ${LIMITS.tweetMaxLength} caracteres`,
  });

export const bioSchema = z.string().trim().max(LIMITS.bioMaxLength);

/** Respuesta paginada por cursor. El cursor es opaco para el cliente. */
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
