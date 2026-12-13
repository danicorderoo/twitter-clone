import { Injectable, type MessageEvent } from '@nestjs/common';
import { Observable, type Subscriber } from 'rxjs';
import { PrismaService } from '../prisma/prisma.service.js';

/** Aviso de un post nuevo de una cuenta seguida. */
export interface PostEvent {
  type: 'post';
  data: { id: string; authorId: string };
}

/** Aviso de una notificación nueva: la web vuelve a pedir el contador (el evento no la trae). */
export interface NotificationEvent {
  type: 'notification';
  data: Record<string, never>;
}

/**
 * Eventos en vivo por usuario (SSE). Las conexiones viven en memoria, en esta instancia de la API:
 * con varias instancias haría falta un canal compartido (Redis pub/sub o `LISTEN/NOTIFY`).
 */
@Injectable()
export class EventsService {
  /** Conexiones abiertas por usuario: una por pestaña. */
  private readonly connections = new Map<
    string,
    Set<Subscriber<MessageEvent>>
  >();

  constructor(private readonly prisma: PrismaService) {}

  /** Stream de eventos de `userId`: se registra al suscribirse y se borra al cerrar. */
  connect(userId: string): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      const tabs = this.connections.get(userId) ?? new Set();
      tabs.add(subscriber);
      this.connections.set(userId, tabs);
      return () => {
        tabs.delete(subscriber);
        if (tabs.size === 0) this.connections.delete(userId);
      };
    });
  }

  /** Conexiones abiertas (pestañas), para tests y diagnóstico. */
  connectedCount(): number {
    let count = 0;
    for (const tabs of this.connections.values()) count += tabs.size;
    return count;
  }

  /** Avisa a todas las pestañas de `userId` que tiene una notificación nueva. Sin conexiones, nada. */
  notify(userId: string): void {
    const event: NotificationEvent = { type: 'notification', data: {} };
    for (const tab of this.connections.get(userId) ?? []) tab.next(event);
  }

  /**
   * Avisa a los seguidores conectados de `authorId` que publicó `postId`. Una sola consulta, y solo
   * entre quienes están conectados; sin nadie conectado, ninguna.
   */
  async postCreated(authorId: string, postId: string): Promise<void> {
    const connected = [...this.connections.keys()];
    if (connected.length === 0) return;

    const followers = await this.prisma.follow.findMany({
      where: { followingId: authorId, followerId: { in: connected } },
      select: { followerId: true },
    });
    const event: PostEvent = { type: 'post', data: { id: postId, authorId } };
    for (const { followerId } of followers) {
      for (const tab of this.connections.get(followerId) ?? []) tab.next(event);
    }
  }
}
