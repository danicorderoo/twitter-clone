import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { PageQueryDto } from '../tweets/dto/page-query.dto.js';
import {
  NotificationPageResponse,
  UnreadCountResponse,
} from './dto/notification.response.js';
import { NotificationsService } from './notifications.service.js';

@ApiTags('notifications')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Mis notificaciones, de la más nueva a la más vieja, de a 20',
  })
  @ApiOkResponse({ type: NotificationPageResponse })
  @ApiBadRequestResponse({
    type: ErrorResponse,
    description: '`INVALID_CURSOR`',
  })
  list(
    @CurrentUser() user: AuthUser,
    @Query() query: PageQueryDto,
  ): Promise<NotificationPageResponse> {
    return this.notifications.list(user.id, query.cursor);
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Cuántas notificaciones no leí' })
  @ApiOkResponse({ type: UnreadCountResponse })
  unreadCount(@CurrentUser() user: AuthUser): Promise<UnreadCountResponse> {
    return this.notifications.unreadCount(user.id);
  }

  @Post('read')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Marcar todas mis notificaciones como leídas hasta ahora',
  })
  @ApiNoContentResponse({ description: 'Marcadas' })
  async markRead(@CurrentUser() user: AuthUser): Promise<void> {
    await this.notifications.markRead(user.id);
  }
}
