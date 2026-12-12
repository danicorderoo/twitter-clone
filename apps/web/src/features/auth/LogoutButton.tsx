'use client';

import { Button } from '@/components/atoms/Button';
import { useLogout } from './useLogout';

export function LogoutButton() {
  const logout = useLogout();
  return (
    <Button
      variant="outline"
      onClick={() => logout.mutate()}
      disabled={logout.isPending}
      data-testid="logout-button"
    >
      Log out
    </Button>
  );
}
