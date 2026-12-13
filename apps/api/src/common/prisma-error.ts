/**
 * Código de un error conocido de Prisma (`P2002`, `P2025`, …) o `undefined` si no lo es.
 * Se detecta por nombre para no depender del cliente generado de Prisma.
 */
export function prismaErrorCode(exception: unknown): string | undefined {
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
