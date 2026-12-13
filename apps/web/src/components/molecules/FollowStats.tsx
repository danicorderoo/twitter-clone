import Link from 'next/link';

export interface FollowStatsProps {
  /** Username del perfil dueño de los contadores. */
  username: string;
  followerCount: number;
  followingCount: number;
}

/**
 * Contadores de seguidores y seguidos del perfil: cada número enlaza a su lista
 * (`/:username/followers` y `/:username/following`) con plural en inglés.
 */
export function FollowStats({ username, followerCount, followingCount }: FollowStatsProps) {
  const followersWord = followerCount === 1 ? 'follower' : 'followers';

  const link =
    'hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ink';

  return (
    <nav aria-label="Follow stats" className="flex items-baseline gap-4 text-muted text-sm">
      <Link data-testid="followers-link" href={`/${username}/followers`} className={link}>
        <span className="font-bold tabular-nums text-foreground">{followerCount}</span>{' '}
        {followersWord}
      </Link>
      <Link data-testid="following-link" href={`/${username}/following`} className={link}>
        <span className="font-bold tabular-nums text-foreground">{followingCount}</span> following
      </Link>
    </nav>
  );
}
