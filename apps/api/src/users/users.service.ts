import { Injectable } from '@nestjs/common';
import { userNotFound } from '../common/user-lookup.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateMeDto } from './dto/update-me.dto.js';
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

  /**
   * Edita el perfil de quien tiene la sesión, nunca el de terceros: el `id` sale de la
   * sesión y el pipe global ya descartó toda propiedad no editable. `undefined` deja el
   * campo como está, así que se puede mandar solo `displayName` o solo `bio`.
   */
  async updateMe(
    userId: string,
    dto: UpdateMeDto,
  ): Promise<UserProfileResponse> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.displayName !== undefined && { displayName: dto.displayName }),
        ...(dto.bio !== undefined && { bio: dto.bio }),
      },
    });
    // El perfil editado es siempre el propio: `followedByMe` es `false` por definición.
    return toUserProfileResponse(user, userId, false);
  }
}
