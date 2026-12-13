import { BadRequestException, Injectable } from '@nestjs/common';
import { userIdByUsername } from '../common/user-lookup.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { FollowStateResponse } from './dto/follow-state.response.js';

@Injectable()
export class FollowsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Seguir es idempotente: `createMany` con `skipDuplicates` (ON CONFLICT DO NOTHING) no falla si
   * el follow ya existe o llega otro en paralelo, y los contadores solo cambian si esta llamada
   * creó la fila (también la notificación a la cuenta seguida). La unicidad la garantiza la clave
   * compuesta de `follows`.
   */
  async follow(
    followerId: string,
    username: string,
  ): Promise<FollowStateResponse> {
    const followingId = await this.target(followerId, username);
    let recipient: string | null = null;
    const state = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.follow.createMany({
        data: [{ followerId, followingId }],
        skipDuplicates: true,
      });
      if (count === 1) {
        recipient = await this.notifications.followed(
          tx,
          followerId,
          followingId,
        );
        await tx.user.update({
          where: { id: followerId },
          data: { followingCount: { increment: 1 } },
        });
        await tx.user.update({
          where: { id: followingId },
          data: { followerCount: { increment: 1 } },
        });
      }
      const { followerCount } = await tx.user.findUniqueOrThrow({
        where: { id: followingId },
        select: { followerCount: true },
      });
      return { following: true, followerCount };
    });
    this.notifications.notify(recipient);
    return state;
  }

  /** Dejar de seguir, también idempotente: los contadores bajan solo si se borró la fila. */
  async unfollow(
    followerId: string,
    username: string,
  ): Promise<FollowStateResponse> {
    const followingId = await this.target(followerId, username);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.follow.deleteMany({
        where: { followerId, followingId },
      });
      if (count === 1) {
        await this.notifications.unfollowed(tx, followerId, followingId);
        await tx.user.update({
          where: { id: followerId },
          data: { followingCount: { decrement: 1 } },
        });
        await tx.user.update({
          where: { id: followingId },
          data: { followerCount: { decrement: 1 } },
        });
      }
      const { followerCount } = await tx.user.findUniqueOrThrow({
        where: { id: followingId },
        select: { followerCount: true },
      });
      return { following: false, followerCount };
    });
  }

  /** La cuenta objetivo; 404 si no existe y 400 `CANNOT_FOLLOW_SELF` si es uno mismo. */
  private async target(followerId: string, username: string): Promise<string> {
    const followingId = await userIdByUsername(this.prisma, username);
    if (followingId === followerId) {
      throw new BadRequestException({
        code: 'CANNOT_FOLLOW_SELF',
        message: 'No podés seguirte a vos mismo',
      });
    }
    return followingId;
  }
}
