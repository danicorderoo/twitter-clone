import { Injectable, Logger } from '@nestjs/common';
import { LIMITS } from '@tc/shared';
import { decodeCursor, encodeCursor, keysetBefore } from '../common/cursor.js';
import { EventsService } from '../events/events.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { mediaUrl } from '../media/media-url.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  NotificationPageResponse,
  UnreadCountResponse,
} from './dto/notification.response.js';

type Tx = Prisma.TransactionClient;

/**
 * Lee, crea y borra notificaciones. Las escrituras van dentro de la transacción de lo que las origina (like, respuesta,
 * follow), y avisa en vivo después de confirmarla. Nunca notifica lo propio; la unicidad la
 * garantiza el índice `notifications_once` (`ON CONFLICT DO NOTHING`).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
  ) {}

  /**
   * Notificaciones de `userId` por `(createdAt DESC, id DESC)` con cursor, como el timeline.
   * "Leída" se calcula contra su `notificationsReadAt`, leído una vez por pedido.
   */
  async list(
    userId: string,
    cursor?: string,
  ): Promise<NotificationPageResponse> {
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    const where: Prisma.NotificationWhereInput = { recipientId: userId };
    const [{ notificationsReadAt }, rows] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { notificationsReadAt: true },
      }),
      this.prisma.notification.findMany({
        where: after ? { AND: [where, keysetBefore(after)] } : where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: LIMITS.pageSize + 1,
        include: {
          actor: {
            select: {
              id: true,
              username: true,
              displayName: true,
              avatarPath: true,
            },
          },
          tweet: { select: { id: true, content: true } },
        },
      }),
    ]);
    const items = rows.slice(0, LIMITS.pageSize);
    const last = items.at(-1);
    return {
      items: items.map(({ id, type, actor, tweet, createdAt }) => ({
        id,
        type,
        actor: {
          id: actor.id,
          username: actor.username,
          displayName: actor.displayName,
          avatarUrl: mediaUrl(actor.avatarPath),
        },
        tweet,
        createdAt: createdAt.toISOString(),
        read: createdAt <= notificationsReadAt,
      })),
      nextCursor:
        rows.length > LIMITS.pageSize && last ? encodeCursor(last) : null,
    };
  }

  /** No leídas: las posteriores a la última lectura (usa el índice por destinataria y fecha). */
  async unreadCount(userId: string): Promise<UnreadCountResponse> {
    const { notificationsReadAt } = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { notificationsReadAt: true },
    });
    const count = await this.prisma.notification.count({
      where: { recipientId: userId, createdAt: { gt: notificationsReadAt } },
    });
    return { count };
  }

  /** Todas leídas hasta ahora: una fila, sin tocar las notificaciones. */
  async markRead(userId: string): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { notificationsReadAt: new Date() },
    });
  }

  /** Like de `actorId` a `tweetId`: avisa a su autora. Devuelve a quién (o null si es propio o ya existía). */
  async liked(
    tx: Tx,
    actorId: string,
    tweetId: string,
  ): Promise<string | null> {
    const rows = await tx.$queryRaw<{ recipientId: string }[]>`
      INSERT INTO notifications (id, type, recipient_id, actor_id, tweet_id)
      SELECT gen_random_uuid(), 'like'::notification_type, author_id, ${actorId}::uuid, id
      FROM tweets WHERE id = ${tweetId}::uuid AND author_id <> ${actorId}::uuid
      ON CONFLICT DO NOTHING
      RETURNING recipient_id AS "recipientId"`;
    return rows[0]?.recipientId ?? null;
  }

  /** Respuesta `replyId` de `actorId` al post `parentId`: avisa a la autora del padre. */
  async replied(
    tx: Tx,
    actorId: string,
    replyId: string,
    parentId: string,
  ): Promise<string | null> {
    const rows = await tx.$queryRaw<{ recipientId: string }[]>`
      INSERT INTO notifications (id, type, recipient_id, actor_id, tweet_id)
      SELECT gen_random_uuid(), 'reply'::notification_type, author_id, ${actorId}::uuid, ${replyId}::uuid
      FROM tweets WHERE id = ${parentId}::uuid AND author_id <> ${actorId}::uuid
      ON CONFLICT DO NOTHING
      RETURNING recipient_id AS "recipientId"`;
    return rows[0]?.recipientId ?? null;
  }

  /** Follow nuevo: avisa a la cuenta seguida (seguirse a sí misma ya está prohibido). */
  async followed(
    tx: Tx,
    actorId: string,
    recipientId: string,
  ): Promise<string | null> {
    const { count } = await tx.notification.createMany({
      data: [{ type: 'follow', actorId, recipientId }],
      skipDuplicates: true,
    });
    return count === 1 ? recipientId : null;
  }

  /** El like se quitó: su notificación ya no corresponde. */
  async unliked(tx: Tx, actorId: string, tweetId: string): Promise<void> {
    await tx.notification.deleteMany({
      where: { type: 'like', actorId, tweetId },
    });
  }

  /** Dejó de seguir: su notificación ya no corresponde. */
  async unfollowed(
    tx: Tx,
    actorId: string,
    recipientId: string,
  ): Promise<void> {
    await tx.notification.deleteMany({
      where: { type: 'follow', actorId, recipientId },
    });
  }

  /**
   * Aviso en vivo a la destinataria, para llamar con la transacción ya confirmada. Sin
   * destinataria (no se creó la notificación), nada. Un fallo del aviso no afecta la escritura.
   */
  notify(recipientId: string | null): void {
    if (!recipientId) return;
    try {
      this.events.notify(recipientId);
    } catch (error) {
      this.logger.error('No se pudo avisar la notificación en vivo', error);
    }
  }
}
