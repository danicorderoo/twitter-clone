import { z } from 'zod';

/** Respuesta no exitosa de la API, con el cuerpo `{ statusCode, code, message, fields? }`. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
  ) {
    super(`La API respondió ${status}`);
  }
}

export interface FormErrors<F extends string> {
  /** Error del formulario entero (se muestra en `form-error`). */
  form?: string;
  fields: Partial<Record<F, string>>;
}

export const GENERIC_ERROR = 'Something went wrong. Please try again.';
const TOO_MANY_ATTEMPTS = 'Too many attempts. Try again in a minute.';

const errorBody = z.object({
  code: z.string(),
  fields: z.record(z.string(), z.unknown()).optional(),
});

interface ErrorMapping<F extends string> {
  /** Mensaje por campo; también se usa cuando la API devuelve VALIDATION_ERROR para ese campo. */
  fieldMessages: Record<F, string>;
  /** Códigos de error propios del formulario: a un campo o al formulario entero. */
  codes?: Record<string, { field?: F; message: string }>;
}

/**
 * Traduce un error de la API a mensajes de la UI en inglés. La UI elige el texto por `code`;
 * el `message` de la API (en español, para desarrolladores) nunca se muestra.
 */
export function toFormErrors<F extends string>(
  error: unknown,
  { fieldMessages, codes = {} }: ErrorMapping<F>,
): FormErrors<F> {
  if (!(error instanceof ApiError)) return { form: GENERIC_ERROR, fields: {} };
  if (error.status === 429) return { form: TOO_MANY_ATTEMPTS, fields: {} };

  const body = errorBody.safeParse(error.body);
  if (!body.success) return { form: GENERIC_ERROR, fields: {} };

  const known = codes[body.data.code];
  if (known) {
    return known.field
      ? { fields: { [known.field]: known.message } as FormErrors<F>['fields'] }
      : { form: known.message, fields: {} };
  }

  if (body.data.code === 'VALIDATION_ERROR' && body.data.fields) {
    const fields: FormErrors<F>['fields'] = {};
    for (const name of Object.keys(body.data.fields)) {
      if (name in fieldMessages) fields[name as F] = fieldMessages[name as F];
    }
    if (Object.keys(fields).length > 0) return { fields };
  }
  return { form: GENERIC_ERROR, fields: {} };
}
