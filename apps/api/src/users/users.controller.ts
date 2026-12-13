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
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiBody,
  ApiConsumes,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import {
  createImageUploadInterceptor,
  type UploadedImage,
} from '../media/image-upload.interceptor.js';
import { SearchUsersQuery } from './dto/search-users.query.js';
import { SuggestionsQuery } from './dto/suggestions.query.js';
import { UpdateAvatarForm } from './dto/update-avatar.form.js';
import { UpdateMeDto } from './dto/update-me.dto.js';
import { UserProfileResponse } from './dto/user-profile.response.js';
import {
  UserSearchResponse,
  UserSuggestionsResponse,
} from './dto/user-summary.response.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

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

  // También antes de /:username (ver /search).
  @Get('suggestions')
  @ApiOperation({
    summary: 'Cuentas sugeridas para seguir',
    description:
      'Las que no son la propia ni están seguidas, de más a menos seguidores y luego por username.',
  })
  @ApiOkResponse({ type: UserSuggestionsResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description: 'VALIDATION_ERROR: limit no es un entero entre 1 y 10',
  })
  suggestions(
    @Query() query: SuggestionsQuery,
    @CurrentUser() viewer: AuthUser,
  ): Promise<UserSuggestionsResponse> {
    return this.users.suggestions(viewer.id, query.limit);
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
  @UseInterceptors(createImageUploadInterceptor('avatar'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ type: UpdateAvatarForm })
  @ApiOperation({
    summary: 'Subir o reemplazar el avatar del perfil propio',
    description:
      'Reemplaza el avatar anterior (su archivo se borra). La respuesta es el perfil actualizado.',
  })
  @ApiOkResponse({ type: UserProfileResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description:
      '`INVALID_IMAGE` (sin archivo, o no es JPEG, PNG, GIF ni WebP) o `IMAGE_TOO_LARGE` (más de 5 MB)',
  })
  updateAvatar(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: UploadedImage | undefined,
  ): Promise<UserProfileResponse> {
    if (!file) {
      throw new BadRequestException({
        code: 'INVALID_IMAGE',
        message: 'Falta el archivo del avatar (campo `avatar`)',
      });
    }
    return this.users.updateAvatar(user.id, file.buffer);
  }
}
