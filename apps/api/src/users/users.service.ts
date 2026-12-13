import { Injectable } from '@nestjs/common';
import { userNotFound } from '../common/user-lookup.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  toUserProfileResponse,
  type UserProfileResponse,
} from './dto/user-profile.response.js';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Devuelve el perfil público de un usuario por username (case-insensitive).
   * Los usernames se guardan en minúsculas, así que basta con normalizar el parámetro.
   * `followedByMe` se calcula con un count sobre `Follow`.
   */
  async getProfile(
    username: string,
    viewerId: string,
  ): Promise<UserProfileResponse> {
    const user = await this.prisma.user.findUnique({
      where: { username: username.toLowerCase() },
    });
    if (!user) throw userNotFound();
    const followedByMeCount = await this.prisma.follow.count({
      where: { followerId: viewerId, followingId: user.id },
    });
    return toUserProfileResponse(user, viewerId, followedByMeCount > 0);
  }
}
