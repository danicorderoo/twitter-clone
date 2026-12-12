import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import type { FieldErrors } from './validation.js';

/** Formato único de error de la API. `fields` solo aparece en errores de validación. */
export interface ErrorBody {
  statusCode: number;
  code: string;
  message: string;
  fields?: FieldErrors;
}

const INTERNAL: ErrorBody = {
  statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
  code: 'INTERNAL_ERROR',
  message: 'Error interno del servidor',
};

const PRISMA_ERRORS: Record<string, ErrorBody> = {
  P2002: {
    statusCode: HttpStatus.CONFLICT,
    code: 'CONFLICT',
    message: 'Ya existe un registro con esos datos',
  },
  P2025: {
    statusCode: HttpStatus.NOT_FOUND,
    code: 'NOT_FOUND',
    message: 'El recurso no existe',
  },
};

/** Se detecta por nombre para no depender del cliente generado de Prisma. */
function prismaErrorCode(exception: unknown): string | undefined {
  if (
    exception instanceof Error &&
    exception.name === 'PrismaClientKnownRequestError' &&
    'code' in exception &&
    typeof exception.code === 'string'
  ) {
    return exception.code;
  }
  return undefined;
}

function isFieldErrors(value: unknown): value is FieldErrors {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fromHttpException(exception: HttpException): ErrorBody {
  const statusCode = exception.getStatus();
  const fallbackCode = HttpStatus[statusCode] ?? 'ERROR';
  const response = exception.getResponse();

  if (typeof response === 'string') {
    return { statusCode, code: fallbackCode, message: response };
  }

  const { code, message, fields } = response as Record<string, unknown>;
  const body: ErrorBody = {
    statusCode,
    code: typeof code === 'string' ? code : fallbackCode,
    message: Array.isArray(message)
      ? message.join('; ')
      : typeof message === 'string'
        ? message
        : exception.message,
  };
  if (isFieldErrors(fields)) body.fields = fields;
  return body;
}

export function toErrorBody(exception: unknown): ErrorBody {
  if (exception instanceof HttpException) return fromHttpException(exception);
  const prismaCode = prismaErrorCode(exception);
  return (prismaCode && PRISMA_ERRORS[prismaCode]) || INTERNAL;
}

/** Filtro global: toda respuesta de error sale como `{ statusCode, code, message }`. */
@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = toErrorBody(exception);
    if (body.statusCode >= 500) {
      this.logger.error(
        exception instanceof Error
          ? (exception.stack ?? exception.message)
          : String(exception),
      );
    }
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(body.statusCode)
      .json(body);
  }
}
