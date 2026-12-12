import {
  BadRequestException,
  ValidationError,
  ValidationPipe,
} from '@nestjs/common';

export type FieldErrors = Record<string, string[]>;

function collectFieldErrors(
  errors: ValidationError[],
  prefix = '',
  out: FieldErrors = {},
): FieldErrors {
  for (const error of errors) {
    const path = prefix ? `${prefix}.${error.property}` : error.property;
    if (error.constraints) out[path] = Object.values(error.constraints);
    if (error.children?.length) collectFieldErrors(error.children, path, out);
  }
  return out;
}

/** Error 400 con los campos inválidos, que el filtro global devuelve en `fields`. */
export function validationException(
  errors: ValidationError[],
): BadRequestException {
  const fields = collectFieldErrors(errors);
  return new BadRequestException({
    code: 'VALIDATION_ERROR',
    message: `Datos inválidos: ${Object.keys(fields).join(', ')}`,
    fields,
  });
}

/** Rechaza propiedades no declaradas y convierte el cuerpo a la clase del DTO. */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: validationException,
  });
}
