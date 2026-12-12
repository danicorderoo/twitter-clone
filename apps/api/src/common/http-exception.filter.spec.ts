import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { IsEmail, IsString, MaxLength } from 'class-validator';
import { HttpExceptionFilter, toErrorBody } from './http-exception.filter.js';
import { createValidationPipe } from './validation.js';

/** Imita un PrismaClientKnownRequestError sin depender del cliente generado. */
function prismaError(code: string): Error {
  const error = new Error(`Prisma error ${code}`);
  error.name = 'PrismaClientKnownRequestError';
  return Object.assign(error, { code });
}

class SignupDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MaxLength(5)
  name!: string;
}

async function validationErrorFor(
  body: Record<string, unknown>,
): Promise<unknown> {
  try {
    await createValidationPipe().transform(body, {
      type: 'body',
      metatype: SignupDto,
    });
  } catch (error) {
    return error;
  }
  throw new Error('Se esperaba un error de validación');
}

describe('toErrorBody', () => {
  it('usa el code explícito de la excepción y su mensaje', () => {
    const body = toErrorBody(
      new ConflictException({
        code: 'USERNAME_TAKEN',
        message: 'Ese usuario ya existe',
      }),
    );
    expect(body).toEqual({
      statusCode: 409,
      code: 'USERNAME_TAKEN',
      message: 'Ese usuario ya existe',
    });
  });

  it('deriva el code del estado HTTP cuando no viene uno', () => {
    expect(toErrorBody(new NotFoundException('El tweet no existe'))).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'El tweet no existe',
    });
    expect(toErrorBody(new ForbiddenException())).toEqual({
      statusCode: 403,
      code: 'FORBIDDEN',
      message: 'Forbidden',
    });
  });

  it('acepta HttpException con respuesta de texto y estado no estándar', () => {
    expect(toErrorBody(new HttpException('Teapot', 418))).toEqual({
      statusCode: 418,
      code: 'I_AM_A_TEAPOT',
      message: 'Teapot',
    });
    expect(toErrorBody(new HttpException('Raro', 599))).toEqual({
      statusCode: 599,
      code: 'ERROR',
      message: 'Raro',
    });
  });

  it('usa el mensaje de la excepción si la respuesta no trae uno', () => {
    expect(
      toErrorBody(new HttpException({ code: 'RATE_LIMITED' }, 429)),
    ).toEqual({
      statusCode: 429,
      code: 'RATE_LIMITED',
      message: 'Http Exception',
    });
  });

  it('une los mensajes cuando la excepción trae un array', () => {
    const body = toErrorBody(
      new BadRequestException(['a es inválido', 'b es inválido']),
    );
    expect(body).toEqual({
      statusCode: 400,
      code: 'BAD_REQUEST',
      message: 'a es inválido; b es inválido',
    });
  });

  it('traduce P2002 de Prisma a 409 CONFLICT', () => {
    expect(toErrorBody(prismaError('P2002'))).toEqual({
      statusCode: 409,
      code: 'CONFLICT',
      message: 'Ya existe un registro con esos datos',
    });
  });

  it('traduce P2025 de Prisma a 404 NOT_FOUND', () => {
    expect(toErrorBody(prismaError('P2025'))).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'El recurso no existe',
    });
  });

  it('trata otros errores de Prisma y errores desconocidos como 500 sin filtrar detalles', () => {
    const expected = {
      statusCode: 500,
      code: 'INTERNAL_ERROR',
      message: 'Error interno del servidor',
    };
    expect(toErrorBody(prismaError('P1001'))).toEqual(expected);
    expect(toErrorBody(new Error('connection string with secret'))).toEqual(
      expected,
    );
    expect(toErrorBody('no es un Error')).toEqual(expected);
  });

  it('marca los campos inválidos y las propiedades no declaradas en errores de validación', async () => {
    const body = toErrorBody(
      await validationErrorFor({
        email: 'no-es-mail',
        name: 'demasiado largo',
        admin: true,
      }),
    );
    expect(body.statusCode).toBe(400);
    expect(body.code).toBe('VALIDATION_ERROR');
    const fields = Object.keys(body.fields ?? {});
    expect(fields.sort()).toEqual(['admin', 'email', 'name']);
    expect(body.message).toBe(
      `Datos inválidos: ${Object.keys(body.fields ?? {}).join(', ')}`,
    );
    expect(body.fields?.['admin']).toEqual(['property admin should not exist']);
  });
});

describe('ValidationPipe global', () => {
  it('deja pasar un cuerpo válido convertido a la clase del DTO', async () => {
    const value: unknown = await createValidationPipe().transform(
      { email: 'ana@example.com', name: 'Ana' },
      { type: 'body', metatype: SignupDto },
    );
    expect(value).toBeInstanceOf(SignupDto);
    expect(value).toEqual({ email: 'ana@example.com', name: 'Ana' });
  });

  it('acumula los errores de objetos anidados con su ruta', async () => {
    const { validationException } = await import('./validation.js');
    const exception = validationException([
      {
        property: 'profile',
        children: [
          {
            property: 'bio',
            constraints: { maxLength: 'bio es muy larga' },
            children: [],
          },
        ],
      },
    ]);
    expect(toErrorBody(exception).fields).toEqual({
      'profile.bio': ['bio es muy larga'],
    });
  });
});

describe('HttpExceptionFilter', () => {
  function hostWith(response: {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  }) {
    return {
      switchToHttp: () => ({ getResponse: () => response }),
    } as unknown as ArgumentsHost;
  }

  it('responde con el estado y el cuerpo en formato único', () => {
    const response = { status: vi.fn(), json: vi.fn() };
    response.status.mockReturnValue(response);

    new HttpExceptionFilter().catch(
      new NotFoundException('No está'),
      hostWith(response),
    );

    expect(response.status).toHaveBeenCalledWith(404);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'No está',
    });
  });

  it('registra los errores 500 en el log', () => {
    const response = { status: vi.fn(), json: vi.fn() };
    response.status.mockReturnValue(response);
    const filter = new HttpExceptionFilter();
    const log = vi
      .spyOn(filter['logger'], 'error')
      .mockImplementation(() => undefined);

    const withoutStack = new Error('sin stack');
    withoutStack.stack = undefined;

    filter.catch(new Error('boom'), hostWith(response));
    filter.catch('texto', hostWith(response));
    filter.catch(withoutStack, hostWith(response));

    expect(response.status).toHaveBeenCalledWith(500);
    expect(log).toHaveBeenCalledTimes(3);
    expect(log.mock.calls[0]?.[0]).toContain('boom');
    expect(log.mock.calls[1]?.[0]).toBe('texto');
    expect(log.mock.calls[2]?.[0]).toBe('sin stack');
  });

  it('no registra en el log los errores 4xx', () => {
    const response = { status: vi.fn(), json: vi.fn() };
    response.status.mockReturnValue(response);
    const filter = new HttpExceptionFilter();
    const log = vi
      .spyOn(filter['logger'], 'error')
      .mockImplementation(() => undefined);

    filter.catch(new NotFoundException(), hostWith(response));

    expect(log).not.toHaveBeenCalled();
  });
});
