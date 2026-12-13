import type { Metadata } from 'next';
import { FollowListScreen } from '@/features/social/FollowListScreen';

export const metadata: Metadata = { title: 'Following' };

/** Cuentas que sigue un perfil, con scroll infinito virtualizado por cursor. */
export default function FollowingPage({ params }: PageProps<'/[username]/following'>) {
  return <FollowListScreen params={params} kind="following" />;
}
