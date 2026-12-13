import type { MessageEvent } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { EventsService } from './events.service.js';

/** Prisma falso: `followers` dice quién sigue a quién (seguidor → cuentas seguidas). */
function fakePrisma(followers: Record<string, string[]> = {}) {
  const findMany = vi.fn(
    ({
      where,
    }: {
      where: { followingId: string; followerId: { in: string[] } };
    }) =>
      Promise.resolve(
        where.followerId.in
          .filter((id) => followers[id]?.includes(where.followingId))
          .map((followerId) => ({ followerId })),
      ),
  );
  return {
    prisma: { follow: { findMany } } as unknown as PrismaService,
    findMany,
  };
}

/** Se conecta como `userId` y junta lo que le llega. */
function listen(events: EventsService, userId: string) {
  const received: MessageEvent[] = [];
  const subscription = events
    .connect(userId)
    .subscribe((event) => received.push(event));
  return { received, close: () => subscription.unsubscribe() };
}

describe('EventsService', () => {
  it('le avisa del post nuevo solo a los seguidores conectados del autor', async () => {
    const { prisma } = fakePrisma({ beto: ['ana'], caro: ['ana'], dani: [] });
    const events = new EventsService(prisma);
    const beto = listen(events, 'beto');
    const caro = listen(events, 'caro');
    const dani = listen(events, 'dani');
    const ana = listen(events, 'ana');

    await events.postCreated('ana', 'p1');

    const expected = [{ type: 'post', data: { id: 'p1', authorId: 'ana' } }];
    expect(beto.received).toEqual(expected);
    expect(caro.received).toEqual(expected);
    expect(dani.received).toEqual([]);
    expect(ana.received).toEqual([]);
  });

  it('cada pestaña abierta de la misma cuenta recibe el aviso', async () => {
    const { prisma } = fakePrisma({ beto: ['ana'] });
    const events = new EventsService(prisma);
    const tab1 = listen(events, 'beto');
    const tab2 = listen(events, 'beto');

    await events.postCreated('ana', 'p1');

    expect(tab1.received).toHaveLength(1);
    expect(tab2.received).toHaveLength(1);
  });

  it('consulta los seguidores una sola vez, y solo entre los conectados', async () => {
    const { prisma, findMany } = fakePrisma({ beto: ['ana'] });
    const events = new EventsService(prisma);
    listen(events, 'beto');
    listen(events, 'beto');
    listen(events, 'caro');

    await events.postCreated('ana', 'p1');

    expect(findMany).toHaveBeenCalledTimes(1);
    const [{ where }] = findMany.mock.calls[0]!;
    expect(where.followingId).toBe('ana');
    expect([...where.followerId.in].sort()).toEqual(['beto', 'caro']);
  });

  it('sin nadie conectado no consulta la base', async () => {
    const { prisma, findMany } = fakePrisma();
    const events = new EventsService(prisma);

    await events.postCreated('ana', 'p1');

    expect(findMany).not.toHaveBeenCalled();
  });

  it('al cerrar la conexión deja de recibir y sale de la lista de conectados', async () => {
    const { prisma, findMany } = fakePrisma({ beto: ['ana'] });
    const events = new EventsService(prisma);
    const beto = listen(events, 'beto');

    beto.close();
    await events.postCreated('ana', 'p1');

    expect(beto.received).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
    expect(events.connectedCount()).toBe(0);
  });

  it('si cierra una pestaña, la otra de la misma cuenta sigue recibiendo', async () => {
    const { prisma } = fakePrisma({ beto: ['ana'] });
    const events = new EventsService(prisma);
    const tab1 = listen(events, 'beto');
    const tab2 = listen(events, 'beto');

    tab1.close();
    await events.postCreated('ana', 'p1');

    expect(tab1.received).toEqual([]);
    expect(tab2.received).toHaveLength(1);
    expect(events.connectedCount()).toBe(1);
  });

  it('una notificación llega a todas las pestañas de la destinataria y a nadie más, sin consultar la base', () => {
    const { prisma, findMany } = fakePrisma();
    const events = new EventsService(prisma);
    const tab1 = listen(events, 'beto');
    const tab2 = listen(events, 'beto');
    const other = listen(events, 'ana');

    events.notify('beto');
    events.notify('nadie');

    const expected = [{ type: 'notification', data: {} }];
    expect(tab1.received).toEqual(expected);
    expect(tab2.received).toEqual(expected);
    expect(other.received).toEqual([]);
    expect(findMany).not.toHaveBeenCalled();
  });
});
