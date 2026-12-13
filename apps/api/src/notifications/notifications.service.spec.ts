import type { EventsService } from '../events/events.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

function setup() {
  const events = { notify: vi.fn() };
  const tx = {
    $queryRaw: vi.fn(),
    notification: {
      createMany: vi.fn(),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  };
  const service = new NotificationsService(
    {} as PrismaService,
    events as unknown as EventsService,
  );
  return {
    events,
    tx,
    txClient: tx as unknown as Prisma.TransactionClient,
    service,
  };
}

describe('NotificationsService', () => {
  it('like y respuesta devuelven la destinataria que insertó la base, o null si no insertó nada', async () => {
    const { tx, txClient, service } = setup();
    tx.$queryRaw
      .mockResolvedValueOnce([{ recipientId: 'beto' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ recipientId: 'cata' }]);

    expect(await service.liked(txClient, 'ana', 't1')).toBe('beto');
    // Propio o repetido: el INSERT … SELECT no devuelve filas.
    expect(await service.liked(txClient, 'ana', 't1')).toBeNull();
    expect(await service.replied(txClient, 'ana', 'r1', 't2')).toBe('cata');
  });

  it('follow: avisa solo si creó la fila', async () => {
    const { tx, txClient, service } = setup();
    tx.notification.createMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    expect(await service.followed(txClient, 'ana', 'beto')).toBe('beto');
    expect(await service.followed(txClient, 'ana', 'beto')).toBeNull();
    expect(tx.notification.createMany).toHaveBeenCalledWith({
      data: [{ type: 'follow', actorId: 'ana', recipientId: 'beto' }],
      skipDuplicates: true,
    });
  });

  it('unlike y unfollow borran exactamente su notificación', async () => {
    const { tx, txClient, service } = setup();

    await service.unliked(txClient, 'ana', 't1');
    await service.unfollowed(txClient, 'ana', 'beto');

    expect(tx.notification.deleteMany).toHaveBeenNthCalledWith(1, {
      where: { type: 'like', actorId: 'ana', tweetId: 't1' },
    });
    expect(tx.notification.deleteMany).toHaveBeenNthCalledWith(2, {
      where: { type: 'follow', actorId: 'ana', recipientId: 'beto' },
    });
  });

  it('notify avisa en vivo solo con destinataria, y un fallo del aviso no se propaga', () => {
    const { events, service } = setup();

    service.notify(null);
    expect(events.notify).not.toHaveBeenCalled();

    service.notify('beto');
    expect(events.notify).toHaveBeenCalledWith('beto');

    events.notify.mockImplementationOnce(() => {
      throw new Error('stream cerrado');
    });
    expect(() => service.notify('beto')).not.toThrow();
  });
});
