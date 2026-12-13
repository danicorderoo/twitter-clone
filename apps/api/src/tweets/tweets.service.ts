import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { NotificationsService } from '../notifications/notifications.service.js';
import { EventsService } from '../events/events.service.js';
import { invalidImage } from '../media/image-upload.interceptor.js';
import { detectImageType } from '../media/image-type.js';
import { StorageService } from '../media/storage.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { tweetNotFound } from './tweet-id.js';
import {
  toTweetResponse,
  tweetInclude,
  type TweetResponse,
} from './dto/tweet.response.js';

/** Fila que devuelve el DELETE recursivo de una conversación. */
interface DeletedRow {
  id: string;
  authorId: string;
  imagePath: string | null;
}

@Injectable()
export class TweetsService {
  private readonly logger = new Logger(TweetsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly events: EventsService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Crea el tweet y suma el `tweetCount` del autor en la misma transacción; si es una respuesta,
   * también el `replyCount` del padre (ese update toma el lock de la fila: si el padre ya no
   * existe, 404 y nada se crea). Si trae imagen, se valida su tipo real y se guarda antes; si la
   * transacción falla, el archivo se borra. Ya confirmado, un post raíz se avisa en vivo a los
   * seguidores conectados (sin esperar: un error al avisar no cambia la respuesta); una respuesta
   * no, porque no aparece en los feeds, pero sí notifica a la autora del padre (en la misma
   * transacción, y en vivo ya confirmada).
   */
  async create(
    authorId: string,
    content: string,
    image?: Buffer,
    replyToId?: string,
  ): Promise<TweetResponse> {
    let imagePath: string | null = null;
    if (image) {
      const ext = detectImageType(image);
      if (!ext) throw invalidImage();
      imagePath = await this.storage.save(image, ext);
    }

    try {
      let recipient: string | null = null;
      const tweet = await this.prisma.$transaction(async (tx) => {
        if (replyToId) {
          const parent = await tx.tweet.updateMany({
            where: { id: replyToId },
            data: { replyCount: { increment: 1 } },
          });
          if (parent.count === 0) throw tweetNotFound();
        }
        const created = await tx.tweet.create({
          data: { authorId, content, imagePath, replyToId: replyToId ?? null },
          include: tweetInclude(authorId),
        });
        await tx.user.update({
          where: { id: authorId },
          data: { tweetCount: { increment: 1 } },
        });
        if (replyToId) {
          recipient = await this.notifications.replied(
            tx,
            authorId,
            created.id,
            replyToId,
          );
        }
        return created;
      });
      this.notifications.notify(recipient);
      if (!replyToId) {
        this.events.postCreated(authorId, tweet.id).catch((error: unknown) => {
          this.logger.error('No se pudo avisar el post nuevo en vivo', error);
        });
      }
      return toTweetResponse(tweet, authorId);
    } catch (error) {
      if (imagePath) await this.removeImage(imagePath);
      throw error;
    }
  }

  /**
   * Borra un tweet propio con toda su conversación (las respuestas a cualquier profundidad, de
   * quien sean, y los likes de todas). Un solo DELETE recursivo devuelve las filas que borró: con
   * eso se resta el `tweetCount` de cada autora y se borran las imágenes de todo el hilo. Si es
   * una respuesta, resta el `replyCount` del padre. Los contadores solo se tocan si esta llamada
   * fue la que borró el post: dos borrados simultáneos restan una sola vez.
   */
  async remove(userId: string, tweetId: string): Promise<void> {
    const tweet = await this.prisma.tweet.findUnique({
      where: { id: tweetId },
      select: { authorId: true, replyToId: true },
    });
    if (!tweet) throw tweetNotFound();
    if (tweet.authorId !== userId) {
      throw new ForbiddenException({
        code: 'NOT_TWEET_OWNER',
        message: 'Solo el autor puede borrar el tweet',
      });
    }

    const deleted = await this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<DeletedRow[]>`
        WITH RECURSIVE thread AS (
          SELECT id FROM tweets WHERE id = ${tweetId}::uuid AND author_id = ${userId}::uuid
          UNION ALL
          SELECT t.id FROM tweets t JOIN thread ON t.reply_to_id = thread.id
        )
        DELETE FROM tweets WHERE id IN (SELECT id FROM thread)
        RETURNING id, author_id AS "authorId", image_path AS "imagePath"`;
      if (!rows.some((row) => row.id === tweetId)) return null;

      const perAuthor = new Map<string, number>();
      for (const row of rows) {
        perAuthor.set(row.authorId, (perAuthor.get(row.authorId) ?? 0) + 1);
      }
      for (const [authorId, count] of perAuthor) {
        await tx.user.update({
          where: { id: authorId },
          data: { tweetCount: { decrement: count } },
        });
      }
      // `updateMany`: el padre puede haberse borrado a la vez (y con él, este post).
      if (tweet.replyToId) {
        await tx.tweet.updateMany({
          where: { id: tweet.replyToId },
          data: { replyCount: { decrement: 1 } },
        });
      }
      return rows;
    });
    if (!deleted) throw tweetNotFound();
    for (const { imagePath } of deleted) {
      if (imagePath) await this.removeImage(imagePath);
    }
  }

  /** Borra un archivo sin hacer fallar la operación: un huérfano en disco no rompe nada. */
  private async removeImage(name: string): Promise<void> {
    try {
      await this.storage.remove(name);
    } catch (error) {
      this.logger.warn(`No se pudo borrar la imagen ${name}: ${String(error)}`);
    }
  }
}
