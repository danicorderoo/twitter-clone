import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { detectImageType } from '../media/image-type.js';
import { StorageService } from '../media/storage.service.js';
import { SearchUsersQuery } from './dto/search-users.query.js';
import { UpdateMeDto } from './dto/update-me.dto.js';
import { UserProfileResponse } from './dto/user-profile.response.js';
import { UserSearchResponse } from './dto/user-summary.response.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly storage: StorageService,
  ) {}

  // IMPORTANTE: GET /search declarado ANTES de /:username para que Nest no
  // interprete el literal "search" como un username.
  @Get('search')
  @ApiOperation({
    summary:
      'Buscar usuarios por username o displayName (parcial, sin acentos ni mayúsculas)',
  })
  @ApiOkResponse({ type: UserSearchResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description:
      'VALIDATION_ERROR: q vacío o solo espacios; INVALID_CURSOR: cursor inválido',
  })
  searchUsers(
    @Query() query: SearchUsersQuery,
    @CurrentUser() viewer: AuthUser,
  ): Promise<UserSearchResponse> {
    return this.users.searchUsers(query.q, viewer.id, query.cursor);
  }

  @Get(':username')
  @ApiOperation({ summary: 'Ver el perfil público de un usuario' })
  @ApiOkResponse({ type: UserProfileResponse })
  @ApiNotFoundResponse({
    type: ErrorResponse,
    description: 'USER_NOT_FOUND: el usuario no existe',
  })
  getProfile(
    @Param('username') username: string,
    @CurrentUser() viewer: AuthUser,
  ): Promise<UserProfileResponse> {
    return this.users.getProfile(username, viewer.id);
  }

  @Patch('me')
  @ApiOperation({
    summary: 'Editar el perfil propio (displayName y/o bio)',
  })
  @ApiOkResponse({ type: UserProfileResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description:
      'VALIDATION_ERROR: campos inválidos o propiedades no editables',
  })
  updateMe(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateMeDto,
  ): Promise<UserProfileResponse> {
    return this.users.updateMe(user.id, dto);
  }

  @Patch('me/avatar')
  @UseInterceptors(FileInterceptor('avatar'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Subir o reemplazar el avatar del perfil propio' })
  @ApiOkResponse({ type: UserProfileResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description: 'INVALID_IMAGE: archivo ausente o tipo no admitido',
  })
  async updateAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile()
    file: { buffer: Buffer; size: number; mimetype: string } | undefined,
  ): Promise<UserProfileResponse> {
    if (!file?.buffer) {
      throw new BadRequestException({
        code: 'INVALID_IMAGE',
        message: 'Se requiere un archivo de imagen',
      });
    }
    const ext = detectImageType(file.buffer);
    if (!ext) {
      throw new BadRequestException({
        code: 'INVALID_IMAGE',
        message: 'Tipo de imagen no admitido (JPEG, PNG, GIF o WebP)',
      });
    }
    const name = await this.storage.save(file.buffer, ext);
    return this.users.updateAvatar(user.id, name);
  }
}
