interface PrismaKnownError {
  code: string;
  meta?: {
    /** Sin driver adapter: columnas del índice violado. */
    target?: unknown;
    /** Con `@prisma/adapter-pg`: nombre del índice en la causa. */
    driverAdapterError?: { cause?: { constraint?: { index?: unknown } } };
  };
}

function asPrismaError(error: unknown): PrismaKnownError | undefined {
  if (
    error instanceof Error &&
    error.name === 'PrismaClientKnownRequestError' &&
    'code' in error
  ) {
    return error as unknown as PrismaKnownError;
  }
  return undefined;
}

/** `P2002`: se violó una restricción de unicidad de la base. */
export function isUniqueViolation(error: unknown): boolean {
  return asPrismaError(error)?.code === 'P2002';
}

/** Si la violación de unicidad fue sobre esa columna (p. ej. `email` o `username`). */
export function uniqueViolationOn(error: unknown, column: string): boolean {
  const prismaError = asPrismaError(error);
  if (prismaError?.code !== 'P2002') return false;

  const { target, driverAdapterError } = prismaError.meta ?? {};
  if (Array.isArray(target)) return target.includes(column);

  const index = driverAdapterError?.cause?.constraint?.index;
  return (
    typeof index === 'string' && new RegExp(`(^|_)${column}(_|$)`).test(index)
  );
}
