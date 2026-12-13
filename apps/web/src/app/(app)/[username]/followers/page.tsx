import type { Metadata } from 'next';
import { FollowListScreen } from '@/features/social/FollowListScreen';

export const metadata: Metadata = { title: 'Followers' };

/** Seguidores de un perfil, con scroll infinito virtualizado por cursor. */
export default function FollowersPage({ params }: PageProps<'/[username]/followers'>) {
  return <FollowListScreen params={params} kind="followers" />;
}
