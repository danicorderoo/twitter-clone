import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FollowStats } from './FollowStats';

describe('FollowStats', () => {
  it('enlaza los contadores a las listas de seguidores y seguidos (4.4)', () => {
    render(<FollowStats username="beto" followerCount={5} followingCount={2} />);

    const followers = screen.getByTestId('followers-link');
    expect(followers).toHaveAttribute('href', '/beto/followers');
    expect(followers).toHaveTextContent('5 followers');

    const following = screen.getByTestId('following-link');
    expect(following).toHaveAttribute('href', '/beto/following');
    expect(following).toHaveTextContent('2 following');
  });

  it('usa la forma singular de "follower" con exactamente un seguidor', () => {
    render(<FollowStats username="ana" followerCount={1} followingCount={1} />);

    expect(screen.getByTestId('followers-link')).toHaveTextContent('1 follower');
    // "following" es invariable en inglés.
    expect(screen.getByTestId('following-link')).toHaveTextContent('1 following');
  });

  it('pluriza el cero como en inglés ("0 followers")', () => {
    render(<FollowStats username="nueva" followerCount={0} followingCount={0} />);

    expect(screen.getByTestId('followers-link')).toHaveTextContent('0 followers');
    expect(screen.getByTestId('following-link')).toHaveTextContent('0 following');
  });
});
