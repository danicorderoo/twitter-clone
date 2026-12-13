import { Injectable } from '@nestjs/common';
import { LIMITS } from '@tc/shared';
import { decodeCursor, encodeCursor } from '../common/cursor.js';
import { userIdByUsername } from '../common/user-lookup.js';
import { mediaUrl } from '../media/media-url.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UserPageResponse } from './dto/user-summary.response.js';

type Direction = 'followers' | 'following';

const summary = {
  id: true,
  username: true,
  displayName: true,
  bio: true,
  avatarPath: true,
} as const;

@Injectable()
export class FollowListsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Seguidores (`followers`) o cuentas seguidas (`following`) de `username`, del follow más reciente al más antiguo. */
  async list(
    viewerId: string,
    username: string,
    direction: Direction,
    cursor?: string,
  ): Promise<UserPageResponse> {
    const userId = await userIdByUsername(this.prisma, username);
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    // La otra punta del follow es la cuenta que se lista; su id desempata los follows del mismo instante.
    const other = direction === 'followers' ? 'followerId' : 'followingId';
    const own =
      direction === 'followers'
        ? { followingId: userId }
        : { followerId: userId };

    const rows = await this.prisma.follow.findMany({
      where: after
        ? {
            ...own,
            OR: [
              { createdAt: { lt: after.createdAt } },
              { createdAt: after.createdAt, [other]: { lt: after.id } },
            ],
          }
        : own,
      orderBy: [{ createdAt: 'desc' }, { [other]: 'desc' }],
      take: LIMITS.pageSize + 1,
      select: {
        createdAt: true,
        follower: direction === 'followers' ? { select: summary } : false,
        following: direction === 'following' ? { select: summary } : false,
      },
    });
    const page = rows.slice(0, LIMITS.pageSize).map((row) => ({
      createdAt: row.createdAt,
      user: (direction === 'followers' ? row.follower : row.following)!,
    }));

    // followedByMe en una sola consulta para toda la página.
    const ids = page.map(({ user }) => user.id);
    const mine = await this.prisma.follow.findMany({
      where: { followerId: viewerId, followingId: { in: ids } },
      select: { followingId: true },
    });
    const followed = new Set(mine.map((f) => f.followingId));

    const last = page.at(-1);
    return {
      items: page.map(({ user: { avatarPath, ...user } }) => ({
        ...user,
        avatarUrl: mediaUrl(avatarPath),
        followedByMe: followed.has(user.id),
        isMe: user.id === viewerId,
      })),
      nextCursor:
        rows.length > LIMITS.pageSize && last
          ? encodeCursor({ createdAt: last.createdAt, id: last.user.id })
          : null,
    };
  }
}
