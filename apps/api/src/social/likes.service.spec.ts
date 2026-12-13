import { NotFoundException } from '@nestjs/common';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { LikesService } from './likes.service.js';

/** Error de Prisma como lo lanza el cliente (se detecta por nombre y código). */
function prismaError(code: string): Error {
  return Object.assign(new Error(`prisma ${code}`), {
    name: 'PrismaClientKnownRequestError',
    code,
  });
}

function service(transactionError: Error) {
  const prisma = {
    tweet: { count: vi.fn().mockResolvedValue(1) },
    $transaction: vi.fn().mockRejectedValue(transactionError),
  } as unknown as PrismaService;
  return new LikesService(prisma, {} as NotificationsService);
}

describe('LikesService con el post borrado a mitad de camino', () => {
  it.each([
    ['like: el insert choca con la FK (P2003)', 'like', 'P2003'],
    ['like: el post ya no está al leer el contador (P2025)', 'like', 'P2025'],
    [
      'unlike: el post ya no está al leer el contador (P2025)',
      'unlike',
      'P2025',
    ],
  ] as const)('%s → 404 TWEET_NOT_FOUND', async (_caso, method, code) => {
    const error = await service(prismaError(code))
      [method]('ana', 'tweet-1')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).getResponse()).toMatchObject({
      code: 'TWEET_NOT_FOUND',
    });
  });

  it('otros errores de la base no se disfrazan de 404', async () => {
    const boom = prismaError('P1001');

    await expect(service(boom).like('ana', 'tweet-1')).rejects.toBe(boom);
  });
});
