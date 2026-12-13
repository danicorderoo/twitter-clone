import { Controller, type MessageEvent, Res, Sse } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { interval, map, merge, type Observable } from 'rxjs';
import { type AuthUser, CurrentUser } from '../auth/current-user.decorator.js';
import { ErrorResponse } from '../common/dto/error.response.js';
import { EventsService } from './events.service.js';

/** Latido: Render, Cloudflare y el proxy de Next cortan conexiones inactivas. */
export const HEARTBEAT_MS = 25_000;

@ApiTags('events')
@ApiCookieAuth('sid')
@ApiUnauthorizedResponse({ type: ErrorResponse, description: 'Sin sesión' })
@Controller()
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Sse('events')
  @ApiOperation({
    summary: 'Eventos en vivo de mi sesión (Server-Sent Events)',
    description:
      'Stream que no termina. Eventos: `post` (`{ id, authorId }`, post nuevo de una cuenta que sigo) y `ping` (latido cada 25 s, sin datos útiles). Los eventos ocurridos mientras no había conexión no se reenvían.',
  })
  @ApiOkResponse({
    description: 'Stream `text/event-stream`',
    content: { 'text/event-stream': { schema: { type: 'string' } } },
  })
  stream(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Pick<Response, 'setHeader'>,
  ): Observable<MessageEvent> {
    // Nginx y otros proxies acumulan respuestas por defecto; con SSE eso retrasa cada evento.
    res.setHeader('X-Accel-Buffering', 'no');
    const heartbeat = interval(HEARTBEAT_MS).pipe(
      map((): MessageEvent => ({ type: 'ping', data: {} })),
    );
    return merge(this.events.connect(user.id), heartbeat);
  }
}
