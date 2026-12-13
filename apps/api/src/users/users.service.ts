import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { userNotFound } from '../common/user-lookup.js';
import { Prisma } from '../generated/prisma/client.js';
import { invalidImage } from '../media/image-upload.interceptor.js';
import { detectImageType } from '../media/image-type.js';
import { mediaUrl } from '../media/media-url.js';
import { StorageService } from '../media/storage.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateMeDto } from './dto/update-me.dto.js';
import {
  toUserProfileResponse,
  type UserProfileResponse,
} from './dto/user-profile.response.js';
import type {
  UserSearchResponse,
  UserSuggestionsResponse,
} from './dto/user-summary.response.js';

/** Número de resultados por página en la búsqueda. */
const SEARCH_PAGE_SIZE = 20;

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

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

  /**
   * Cuentas para seguir: ni la propia ni las que ya sigue, de más a menos seguidores (contador
   * desnormalizado, sin COUNT) y luego por username para un orden estable. Es un top N corto, no
   * un listado que se recorre: por eso no lleva cursor.
   */
  async suggestions(
    viewerId: string,
    limit: number,
  ): Promise<UserSuggestionsResponse> {
    const users = await this.prisma.user.findMany({
      where: {
        id: { not: viewerId },
        followers: { none: { followerId: viewerId } },
      },
      orderBy: [{ followerCount: 'desc' }, { username: 'asc' }],
      take: limit,
      select: {
        id: true,
        username: true,
        displayName: true,
        bio: true,
        avatarPath: true,
      },
    });
    return {
      users: users.map(({ avatarPath, ...user }) => ({
        ...user,
        avatarUrl: mediaUrl(avatarPath),
        followedByMe: false,
        isMe: false,
      })),
    };
  }

  /**
   * Reemplaza el avatar de quien tiene la sesión. Valida el tipo real de la imagen y la guarda;
   * después, en una transacción, bloquea la fila del usuario (`FOR UPDATE`) para leer el avatar
   * anterior y escribir el nuevo sin que dos subidas simultáneas lean el mismo "anterior". Si la
   * transacción falla se borra el archivo nuevo; si sale bien, el anterior. Así no quedan
   * archivos huérfanos en el almacenamiento.
   */
  async updateAvatar(
    userId: string,
    image: Buffer,
  ): Promise<UserProfileResponse> {
    const ext = detectImageType(image);
    if (!ext) throw invalidImage();
    const avatarPath = await this.storage.save(image, ext);

    let previous: string | null;
    let user: Awaited<ReturnType<typeof this.prisma.user.update>>;
    try {
      ({ previous, user } = await this.prisma.$transaction(async (tx) => {
        const [locked] = await tx.$queryRaw<{ avatar_path: string | null }[]>`
          SELECT avatar_path FROM users WHERE id = ${userId}::uuid FOR UPDATE
        `;
        const updated = await tx.user.update({
          where: { id: userId },
          data: { avatarPath },
        });
        return { previous: locked?.avatar_path ?? null, user: updated };
      }));
    } catch (error) {
      await this.removeFile(avatarPath);
      throw error;
    }

    if (previous) await this.removeFile(previous);
    return toUserProfileResponse(user, userId, false);
  }

  /** Borra un archivo del almacenamiento; si falla, solo lo registra (el dato ya es correcto). */
  private async removeFile(name: string): Promise<void> {
    try {
      await this.storage.remove(name);
    } catch (error) {
      this.logger.warn(`No se pudo borrar el avatar ${name}: ${String(error)}`);
    }
  }

  /**
   * Busca usuarios cuyo `username` o `displayName` contenga `q` (parcial, insensible a
   * mayúsculas y acentos básicos; `%`, `_` y `\\` se buscan literalmente). Orden: primero los
   * usernames que empiezan con `q`, después el resto; dentro de cada grupo, por username.
   *
   * El cursor es la posición `(esPrefijo, username)` del último resultado: como el orden tiene
   * dos claves, el cursor también, así una página que termina en el grupo de prefijos sigue con el
   * resto del grupo y luego con todo el grupo siguiente, sin saltear cuentas de username menor.
   * El parámetro `q` llega ya validado (mínimo 1 carácter no-espacio) desde el controlador.
   */
  async searchUsers(
    q: string,
    viewerId: string,
    cursor?: string,
  ): Promise<UserSearchResponse> {
    const after = cursor === undefined ? undefined : decodeSearchCursor(cursor);
    const term = escapeLike(q.trim().toLowerCase());
    const contains = `%${term}%`;
    const prefix = `${term}%`;

    const afterCondition = !after
      ? Prisma.empty
      : after.prefix
        ? Prisma.sql`WHERE (is_prefix AND username > ${after.username}) OR NOT is_prefix`
        : Prisma.sql`WHERE NOT is_prefix AND username > ${after.username}`;

    const rows = await this.prisma.$queryRaw<SearchRow[]>`
      WITH matches AS (
        SELECT id, username, display_name, bio, avatar_path,
          unaccent(lower(username)) ILIKE unaccent(${prefix}) ESCAPE '\\' AS is_prefix
        FROM users
        WHERE unaccent(lower(username)) ILIKE unaccent(${contains}) ESCAPE '\\'
           OR unaccent(lower(display_name)) ILIKE unaccent(${contains}) ESCAPE '\\'
      )
      SELECT id, username, display_name, bio, avatar_path, is_prefix
      FROM matches
      ${afterCondition}
      ORDER BY is_prefix DESC, username ASC
      LIMIT ${SEARCH_PAGE_SIZE + 1}
    `;

    const page = rows.slice(0, SEARCH_PAGE_SIZE);

    // `followedByMe` para toda la página en una sola consulta.
    const follows = await this.prisma.follow.findMany({
      where: {
        followerId: viewerId,
        followingId: { in: page.map((r) => r.id) },
      },
      select: { followingId: true },
    });
    const followed = new Set(follows.map((f) => f.followingId));

    const last = page.at(-1);
    return {
      users: page.map((row) => ({
        id: row.id,
        username: row.username,
        displayName: row.display_name,
        bio: row.bio,
        avatarUrl: mediaUrl(row.avatar_path),
        followedByMe: followed.has(row.id),
        isMe: row.id === viewerId,
      })),
      ...(rows.length > SEARCH_PAGE_SIZE &&
        last && {
          nextCursor: encodeSearchCursor({
            prefix: last.is_prefix,
            username: last.username,
          }),
        }),
    };
  }
}

interface SearchRow {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_path: string | null;
  is_prefix: boolean;
}

interface SearchCursor {
  prefix: boolean;
  username: string;
}

const USERNAME_RE = /^[a-z0-9_]{1,30}$/;

function invalidCursor(): BadRequestException {
  return new BadRequestException({
    code: 'INVALID_CURSOR',
    message: 'El cursor no es válido',
  });
}

/** Escapa los comodines de `LIKE` para que `%`, `_` y `\\` del término se busquen literalmente. */
function escapeLike(term: string): string {
  return term.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function encodeSearchCursor({ prefix, username }: SearchCursor): string {
  return Buffer.from(JSON.stringify([prefix, username])).toString('base64url');
}

/** Decodifica un cursor de búsqueda; si no es uno emitido por `encodeSearchCursor`, 400 `INVALID_CURSOR`. */
function decodeSearchCursor(cursor: string): SearchCursor {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
  } catch {
    throw invalidCursor();
  }
  if (!Array.isArray(parsed) || parsed.length !== 2) throw invalidCursor();
  const [prefix, username] = parsed as unknown[];
  if (
    typeof prefix !== 'boolean' ||
    typeof username !== 'string' ||
    !USERNAME_RE.test(username)
  ) {
    throw invalidCursor();
  }
  return { prefix, username };
}
