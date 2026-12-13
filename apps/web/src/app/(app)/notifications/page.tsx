import type { Metadata } from 'next';
import { NotificationList } from '@/features/notifications/NotificationList';

export const metadata: Metadata = { title: 'Notifications' };

export default function NotificationsRoute() {
  return (
    <>
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-background px-4 py-2">
        <h1 className="font-bold font-stretch-expanded text-xl tracking-[-0.01em]">
          Notifications
        </h1>
      </header>
      <NotificationList />
    </>
  );
}
