import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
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

@Injectable()
export class TweetsService {
  private readonly logger = new Logger(TweetsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly events: EventsService,
  ) {}

  /**
   * Crea el tweet y suma el `tweetCount` del autor en la misma transacción. Si trae imagen, se
   * valida su tipo real y se guarda antes; si la transacción falla, el archivo se borra. Ya
   * confirmado, avisa en vivo a los seguidores conectados (sin esperar: un error al avisar no
   * cambia la respuesta).
   */
  async create(
    authorId: string,
    content: string,
    image?: Buffer,
  ): Promise<TweetResponse> {
    let imagePath: string | null = null;
    if (image) {
      const ext = detectImageType(image);
      if (!ext) throw invalidImage();
      imagePath = await this.storage.save(image, ext);
    }

    try {
      const tweet = await this.prisma.$transaction(async (tx) => {
        const created = await tx.tweet.create({
          data: { authorId, content, imagePath },
          include: tweetInclude(authorId),
        });
        await tx.user.update({
          where: { id: authorId },
          data: { tweetCount: { increment: 1 } },
        });
        return created;
      });
      this.events.postCreated(authorId, tweet.id).catch((error: unknown) => {
        this.logger.error('No se pudo avisar el post nuevo en vivo', error);
      });
      return toTweetResponse(tweet, authorId);
    } catch (error) {
      if (imagePath) await this.removeImage(imagePath);
      throw error;
    }
  }

  /**
   * Borra un tweet propio (sus likes caen en cascada) y resta el `tweetCount`. El contador solo se
   * toca si esta llamada fue la que borró la fila: dos borrados simultáneos restan una sola vez.
   */
  async remove(userId: string, tweetId: string): Promise<void> {
    const tweet = await this.prisma.tweet.findUnique({
      where: { id: tweetId },
      select: { authorId: true, imagePath: true },
    });
    if (!tweet) throw tweetNotFound();
    if (tweet.authorId !== userId) {
      throw new ForbiddenException({
        code: 'NOT_TWEET_OWNER',
        message: 'Solo el autor puede borrar el tweet',
      });
    }

    const deleted = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.tweet.deleteMany({
        where: { id: tweetId, authorId: userId },
      });
      if (count === 1) {
        await tx.user.update({
          where: { id: userId },
          data: { tweetCount: { decrement: 1 } },
        });
      }
      return count === 1;
    });
    if (!deleted) throw tweetNotFound();
    if (tweet.imagePath) await this.removeImage(tweet.imagePath);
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
