const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const monthDay = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const monthDayYear = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

/** Fecha relativa corta de la UI: "now", "3m", "2h"; luego "Dec 12" (y el año si no es el actual). */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const elapsed = now.getTime() - date.getTime();
  if (elapsed < MINUTE) return 'now';
  if (elapsed < HOUR) return `${Math.floor(elapsed / MINUTE)}m`;
  if (elapsed < DAY) return `${Math.floor(elapsed / HOUR)}h`;
  return date.getUTCFullYear() === now.getUTCFullYear()
    ? monthDay.format(date)
    : monthDayYear.format(date);
}

const fullTime = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
const fullDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/**
 * Fecha y hora completas de la página del post, en la zona horaria de quien lee:
 * "3:42 PM · Dec 13, 2026". Solo en el cliente (la hora local no existe en el servidor).
 */
export function fullDateTime(iso: string): string {
  const date = new Date(iso);
  // ICU separa "PM" con un espacio angosto (U+202F): un espacio común se lee igual en todos lados.
  return `${fullTime.format(date).replace(/\u202f/g, ' ')} · ${fullDate.format(date)}`;
}

const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });

/** Iniciales para el avatar placeholder: primera letra (grafema) de las dos primeras palabras. */
export function initials(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => graphemes.segment(word)[Symbol.iterator]().next().value?.segment ?? '');
  return letters.join('').toUpperCase() || '?';
}

/** Tono (0–359) derivado del id: el mismo usuario tiene el mismo color en todas las pantallas. */
export function avatarHue(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % 360;
}

/**
 * Nombre accesible del botón de like: la acción disponible y el contador ("Like post, 2 likes",
 * "Unlike post, 1 like"). Con solo "Like post", quien usa lector de pantalla no se entera de
 * cuántos likes tiene el post ni de que el contador cambió.
 */
export function likeLabel(liked: boolean, count: number): string {
  return `${liked ? 'Unlike' : 'Like'} post, ${count} ${count === 1 ? 'like' : 'likes'}`;
}
