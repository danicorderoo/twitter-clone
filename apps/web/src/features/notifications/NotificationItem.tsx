import { clsx } from 'clsx';
import { Heart, type LucideIcon, MessageSquare, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { Avatar } from '@/components/atoms/Avatar';
import type { components } from '@/lib/api/schema';
import { relativeTime } from '@/lib/format';

export type Notification = components['schemas']['NotificationResponse'];

const COPY: Record<Notification['type'], { text: string; icon: LucideIcon; tone: string }> = {
  like: { text: 'liked your post', icon: Heart, tone: 'fill-current text-danger' },
  reply: { text: 'replied to your post', icon: MessageSquare, tone: 'text-accent-ink' },
  follow: { text: 'followed you', icon: UserPlus, tone: 'text-accent-ink' },
};

/**
 * Adónde lleva: un like, a mi post (soy su autora); una respuesta, a la respuesta (su autora es la
 * actora); un follow, al perfil de quien me siguió.
 */
export function notificationHref(notification: Notification, myUsername: string): string {
  const { type, actor, tweet } = notification;
  if (type === 'follow' || !tweet) return `/${actor.username}`;
  return `/${type === 'like' ? myUsername : actor.username}/status/${tweet.id}`;
}

export interface NotificationItemProps {
  notification: Notification;
  /** Username de la cuenta con sesión (autora de los posts que recibieron likes). */
  myUsername: string;
  /** Era nueva al abrir la página (o llegó en vivo): franja de acento hasta salir. */
  unread?: boolean;
}

/** Una notificación: ícono del tipo, actora, texto, hora y, si hay post, su texto recortado. Toda la fila es un link. */
export function NotificationItem({
  notification,
  myUsername,
  unread = false,
}: NotificationItemProps) {
  const { actor, tweet, createdAt, type } = notification;
  const { text, icon: Icon, tone } = COPY[type];
  return (
    <Link
      href={notificationHref(notification, myUsername)}
      data-testid="notification"
      data-unread={unread || undefined}
      className={clsx(
        'flex gap-3 border-b border-border px-4 py-3 transition-colors duration-150 hover:bg-hover',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent-ink',
        // Franja de acento a la izquierda (sin mover el contenido) y fondo suave.
        unread && 'bg-hover shadow-[inset_3px_0_0_var(--color-accent)]',
      )}
    >
      <Icon aria-hidden="true" className={clsx('mt-2 size-6 shrink-0', tone)} strokeWidth={1.75} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Avatar id={actor.id} name={actor.displayName} avatarUrl={actor.avatarUrl} size="sm" />
        <p className="break-words">
          {unread && <span className="sr-only">New</span>}
          <span className="font-bold">{actor.displayName}</span> {text}
          <span className="text-muted">
            {' · '}
            <time dateTime={createdAt}>{relativeTime(createdAt)}</time>
          </span>
        </p>
        {tweet && <p className="line-clamp-2 break-words text-muted">{tweet.content}</p>}
      </div>
    </Link>
  );
}
