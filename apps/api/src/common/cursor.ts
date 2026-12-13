import { BadRequestException } from '@nestjs/common';

/** Posición en un listado ordenado por `(createdAt DESC, id DESC)`. */
export interface CursorPosition {
  createdAt: Date;
  id: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function invalidCursor(): BadRequestException {
  return new BadRequestException({
    code: 'INVALID_CURSOR',
    message: 'El cursor no es válido',
  });
}

/** Cursor opaco para el cliente: `base64url(JSON.stringify([createdAt ISO, id]))`. */
export function encodeCursor({ createdAt, id }: CursorPosition): string {
  return Buffer.from(JSON.stringify([createdAt.toISOString(), id])).toString(
    'base64url',
  );
}

/** Decodifica un cursor; si no es uno emitido por `encodeCursor`, 400 `INVALID_CURSOR`. */
export function decodeCursor(cursor: string): CursorPosition {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw invalidCursor();
  }
  if (!Array.isArray(parsed) || parsed.length !== 2) throw invalidCursor();
  const [iso, id] = parsed as unknown[];
  if (typeof iso !== 'string' || typeof id !== 'string' || !UUID.test(id))
    throw invalidCursor();
  const createdAt = new Date(iso);
  if (Number.isNaN(createdAt.getTime())) throw invalidCursor();
  return { createdAt, id };
}

/**
 * Condición keyset `(createdAt, id) < (cursor.createdAt, cursor.id)` para Prisma: los elementos
 * estrictamente posteriores al cursor en el orden `createdAt DESC, id DESC`. Desempata por `id`
 * cuando varios comparten `createdAt`, así no se repiten ni se saltean.
 */
export function keysetBefore({ createdAt, id }: CursorPosition) {
  return {
    OR: [{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: id } }],
  };
}

/**
 * La condición inversa, para listas en orden `createdAt ASC, id ASC` (las respuestas de un post):
 * los elementos estrictamente posteriores al cursor, con el mismo desempate por `id`.
 */
export function keysetAfter({ createdAt, id }: CursorPosition) {
  return {
    OR: [{ createdAt: { gt: createdAt } }, { createdAt, id: { gt: id } }],
  };
}
