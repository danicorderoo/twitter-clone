import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  toTweetResponse,
  tweetInclude,
  type TweetResponse,
} from './dto/tweet.response.js';

export function tweetNotFound(): NotFoundException {
  return new NotFoundException({
    code: 'TWEET_NOT_FOUND',
    message: 'El tweet no existe',
  });
}

@Injectable()
export class TweetsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Crea el tweet y suma el `tweetCount` del autor en la misma transacción. */
  async create(authorId: string, content: string): Promise<TweetResponse> {
    const tweet = await this.prisma.$transaction(async (tx) => {
      const created = await tx.tweet.create({
        data: { authorId, content },
        include: tweetInclude(authorId),
      });
      await tx.user.update({
        where: { id: authorId },
        data: { tweetCount: { increment: 1 } },
      });
      return created;
    });
    return toTweetResponse(tweet, authorId);
  }

  /**
   * Borra un tweet propio (sus likes caen en cascada) y resta el `tweetCount`. El contador solo se
   * toca si esta llamada fue la que borró la fila: dos borrados simultáneos restan una sola vez.
   */
  async remove(userId: string, tweetId: string): Promise<void> {
    const tweet = await this.prisma.tweet.findUnique({
      where: { id: tweetId },
      select: { authorId: true },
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
  }
}
