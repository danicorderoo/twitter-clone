import { NotFoundException } from '@nestjs/common';
import { Logger } from '@nestjs/common';
import type { EventsService } from '../events/events.service.js';
import type { NotificationsService } from '../notifications/notifications.service.js';
import type { StorageService } from '../media/storage.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TweetsService } from './tweets.service.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const IMAGE = '0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png';

function fakeEvents(postCreated = vi.fn().mockResolvedValue(undefined)) {
  return { postCreated } as unknown as EventsService & {
    postCreated: typeof postCreated;
  };
}

/** Notificaciones de mentira: `replied` devuelve la destinataria que se le pida. */
function fakeNotifications(recipient: string | null = null) {
  return {
    replied: vi.fn().mockResolvedValue(recipient),
    notify: vi.fn(),
  };
}
let notifications: NotificationsService;
beforeEach(() => {
  notifications = fakeNotifications() as unknown as NotificationsService;
});

function fakeStorage() {
  return {
    save: vi.fn().mockResolvedValue(IMAGE),
    remove: vi.fn().mockResolvedValue(undefined),
    open: vi.fn(),
  };
}

describe('TweetsService.remove', () => {
  /** Prisma falso: `deleted` son las filas que devuelve el DELETE del hilo. */
  function removePrisma(
    found: { authorId: string; replyToId: string | null } | null,
    deleted: { id: string; authorId: string; imagePath: string | null }[],
  ) {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue(deleted),
      user: { update: vi.fn() },
      tweet: { updateMany: vi.fn() },
    };
    const prisma = {
      tweet: { findUnique: vi.fn().mockResolvedValue(found) },
      $transaction: vi.fn((work: (client: typeof tx) => Promise<unknown>) =>
        work(tx),
      ),
    } as unknown as PrismaService;
    return { prisma, tx };
  }

  it('si otra petición borró el tweet entre la lectura y el borrado, responde 404 y no toca contadores ni imágenes', async () => {
    const { prisma, tx } = removePrisma(
      { authorId: 'ana', replyToId: 'parent' },
      [],
    );
    const storage = fakeStorage();

    await expect(
      new TweetsService(
        prisma,
        storage as unknown as StorageService,
        fakeEvents(),
        notifications,
      ).remove('ana', 'tweet-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.user.update).not.toHaveBeenCalled();
    expect(tx.tweet.updateMany).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('resta tweetCount a cada autora del hilo según cuántos posts suyos se borraron, y replyCount al padre', async () => {
    const { prisma, tx } = removePrisma(
      { authorId: 'ana', replyToId: 'parent' },
      [
        { id: 'tweet-1', authorId: 'ana', imagePath: IMAGE },
        { id: 'r1', authorId: 'beto', imagePath: null },
        { id: 'r2', authorId: 'beto', imagePath: 'other.webp' },
        { id: 'r3', authorId: 'ana', imagePath: null },
      ],
    );
    const storage = fakeStorage();

    await new TweetsService(
      prisma,
      storage as unknown as StorageService,
      fakeEvents(),
      notifications,
    ).remove('ana', 'tweet-1');

    expect(tx.user.update).toHaveBeenCalledTimes(2);
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'ana' },
      data: { tweetCount: { decrement: 2 } },
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'beto' },
      data: { tweetCount: { decrement: 2 } },
    });
    expect(tx.tweet.updateMany).toHaveBeenCalledWith({
      where: { id: 'parent' },
      data: { replyCount: { decrement: 1 } },
    });
    expect(storage.remove.mock.calls).toEqual([[IMAGE], ['other.webp']]);
  });

  it('un post raíz no toca ningún replyCount', async () => {
    const { prisma, tx } = removePrisma({ authorId: 'ana', replyToId: null }, [
      { id: 'tweet-1', authorId: 'ana', imagePath: null },
    ]);

    await new TweetsService(
      prisma,
      fakeStorage() as unknown as StorageService,
      fakeEvents(),
      notifications,
    ).remove('ana', 'tweet-1');

    expect(tx.tweet.updateMany).not.toHaveBeenCalled();
  });

  it('si el archivo no se puede borrar, el post igual queda borrado', async () => {
    const { prisma } = removePrisma({ authorId: 'ana', replyToId: null }, [
      { id: 'tweet-1', authorId: 'ana', imagePath: IMAGE },
    ]);
    const storage = fakeStorage();
    storage.remove.mockRejectedValue(new Error('EBUSY'));

    await expect(
      new TweetsService(
        prisma,
        storage as unknown as StorageService,
        fakeEvents(),
        notifications,
      ).remove('ana', 'tweet-1'),
    ).resolves.toBeUndefined();
    expect(storage.remove).toHaveBeenCalledWith(IMAGE);
  });
});

describe('TweetsService.create', () => {
  it('si la transacción falla, borra la imagen ya guardada y propaga el error', async () => {
    const failure = new Error('db down');
    const prisma = {
      $transaction: vi.fn().mockRejectedValue(failure),
    } as unknown as PrismaService;
    const storage = fakeStorage();

    await expect(
      new TweetsService(
        prisma,
        storage as unknown as StorageService,
        fakeEvents(),
        notifications,
      ).create('ana', '', PNG),
    ).rejects.toBe(failure);
    expect(storage.save).toHaveBeenCalledWith(PNG, 'png');
    expect(storage.remove).toHaveBeenCalledWith(IMAGE);
  });

  /** Transacción que crea el tweet `p1` de `ana` (el include no importa en este test). `tx` queda expuesto para las aserciones. */
  function okPrisma(parentExists = true) {
    const created = {
      id: 'p1',
      authorId: 'ana',
      content: 'hi',
      imagePath: null,
      createdAt: new Date(),
      likeCount: 0,
      replyToId: null,
      replyCount: 0,
      replyTo: null,
      author: {
        id: 'ana',
        username: 'ana',
        displayName: 'Ana',
        avatarPath: null,
      },
      likes: [],
    };
    const tx = {
      tweet: {
        create: vi.fn().mockResolvedValue(created),
        updateMany: vi.fn().mockResolvedValue({ count: parentExists ? 1 : 0 }),
      },
      user: { update: vi.fn() },
    };
    const prisma = {
      $transaction: vi.fn((work: (client: typeof tx) => Promise<unknown>) =>
        work(tx),
      ),
    } as unknown as PrismaService;
    return Object.assign(prisma, { tx });
  }

  it('una respuesta suma replyCount al padre en la transacción, notifica a su autora y no avisa como post nuevo', async () => {
    const events = fakeEvents();
    const prisma = okPrisma();
    const replyNotifications = fakeNotifications('beto');

    const reply = await new TweetsService(
      prisma,
      fakeStorage() as unknown as StorageService,
      events,
      replyNotifications as unknown as NotificationsService,
    ).create('ana', 'hi', undefined, 'parent');

    expect(replyNotifications.replied).toHaveBeenCalledWith(
      prisma.tx,
      'ana',
      reply.id,
      'parent',
    );
    expect(replyNotifications.notify).toHaveBeenCalledWith('beto');

    expect(prisma.tx.tweet.updateMany).toHaveBeenCalledWith({
      where: { id: 'parent' },
      data: { replyCount: { increment: 1 } },
    });
    expect(prisma.tx.tweet.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ replyToId: 'parent' }),
      }),
    );
    expect(events.postCreated).not.toHaveBeenCalled();
  });

  it('si el padre no existe responde 404, no crea el post y borra la imagen', async () => {
    const prisma = okPrisma(false);
    const storage = fakeStorage();

    await expect(
      new TweetsService(
        prisma,
        storage as unknown as StorageService,
        fakeEvents(),
        notifications,
      ).create('ana', 'hi', PNG, 'gone'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.tx.tweet.create).not.toHaveBeenCalled();
    expect(storage.remove).toHaveBeenCalledWith(IMAGE);
  });

  it('después de confirmar, avisa en vivo del post nuevo', async () => {
    const events = fakeEvents();

    const tweet = await new TweetsService(
      okPrisma(),
      fakeStorage() as unknown as StorageService,
      events,
      notifications,
    ).create('ana', 'hi');

    expect(tweet.id).toBe('p1');
    expect(events.postCreated).toHaveBeenCalledWith('ana', 'p1');
  });

  it('si avisar en vivo falla, el post se crea igual y el error queda en el log', async () => {
    const failure = new Error('stream down');
    const events = fakeEvents(vi.fn().mockRejectedValue(failure));
    const log = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});

    const tweet = await new TweetsService(
      okPrisma(),
      fakeStorage() as unknown as StorageService,
      events,
      notifications,
    ).create('ana', 'hi');
    await new Promise((resolve) => setImmediate(resolve));

    expect(tweet.id).toBe('p1');
    expect(log).toHaveBeenCalledWith(
      'No se pudo avisar el post nuevo en vivo',
      failure,
    );
    log.mockRestore();
  });

  it('si la transacción falla, no avisa nada', async () => {
    const events = fakeEvents();
    const prisma = {
      $transaction: vi.fn().mockRejectedValue(new Error('db down')),
    } as unknown as PrismaService;

    await expect(
      new TweetsService(
        prisma,
        fakeStorage() as unknown as StorageService,
        events,
        notifications,
      ).create('ana', 'hi'),
    ).rejects.toThrow('db down');
    expect(events.postCreated).not.toHaveBeenCalled();
  });
});
