import { isUniqueViolation, uniqueViolationOn } from './prisma-errors.js';

function prismaError(code: string, meta?: unknown): Error {
  const error = Object.assign(new Error('prisma'), { code, meta });
  error.name = 'PrismaClientKnownRequestError';
  return error;
}

const adapterMeta = (index: string) => ({
  modelName: 'User',
  driverAdapterError: {
    cause: { kind: 'UniqueConstraintViolation', constraint: { index } },
  },
});

describe('errores de unicidad de Prisma', () => {
  it('reconoce P2002 con el driver adapter (nombre del índice)', () => {
    const error = prismaError('P2002', adapterMeta('users_email_key'));
    expect(isUniqueViolation(error)).toBe(true);
    expect(uniqueViolationOn(error, 'email')).toBe(true);
    expect(uniqueViolationOn(error, 'username')).toBe(false);
  });

  it('reconoce P2002 sin adapter (meta.target)', () => {
    const error = prismaError('P2002', { target: ['username'] });
    expect(uniqueViolationOn(error, 'username')).toBe(true);
    expect(uniqueViolationOn(error, 'email')).toBe(false);
  });

  it('no confunde otros errores', () => {
    expect(isUniqueViolation(prismaError('P2025'))).toBe(false);
    expect(isUniqueViolation(new Error('P2002'))).toBe(false);
    expect(uniqueViolationOn(prismaError('P2002'), 'email')).toBe(false);
    expect(uniqueViolationOn('texto', 'email')).toBe(false);
  });
});
