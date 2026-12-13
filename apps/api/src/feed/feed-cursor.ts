import { BadRequestException } from '@nestjs/common';

/** Posición en "For you": puntaje e id del último post, contra el instante de la primera página. */
export interface FeedPosition {
  asOf: Date;
  score: number;
  id: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function invalidCursor(): BadRequestException {
  return new BadRequestException({
    code: 'INVALID_CURSOR',
    message: 'El cursor no es válido',
  });
}

/**
 * Cursor opaco: `base64url(JSON.stringify([asOf ISO, score, id]))`. El puntaje viaja como número
 * de JSON, que conserva el double exacto: la comparación keyset de la página siguiente no se
 * corre por redondeo.
 */
export function encodeFeedCursor({ asOf, score, id }: FeedPosition): string {
  return Buffer.from(JSON.stringify([asOf.toISOString(), score, id])).toString(
    'base64url',
  );
}

/** Decodifica un cursor de "For you"; si no lo emitió `encodeFeedCursor`, 400 `INVALID_CURSOR`. */
export function decodeFeedCursor(cursor: string): FeedPosition {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw invalidCursor();
  }
  if (!Array.isArray(parsed) || parsed.length !== 3) throw invalidCursor();
  const [iso, score, id] = parsed as unknown[];
  if (
    typeof iso !== 'string' ||
    typeof score !== 'number' ||
    !Number.isFinite(score) ||
    score < 0 ||
    typeof id !== 'string' ||
    !UUID.test(id)
  )
    throw invalidCursor();
  const asOf = new Date(iso);
  if (Number.isNaN(asOf.getTime())) throw invalidCursor();
  return { asOf, score, id };
}
