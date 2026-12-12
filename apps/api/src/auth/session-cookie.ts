import type { CookieOptions, Response } from 'express';

export const SESSION_COOKIE = 'sid';

interface CookieSettings {
  ttlDays: number;
  secure: boolean;
}

function baseOptions({ secure }: CookieSettings): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure, path: '/' };
}

/** Cookie de sesión: httpOnly, SameSite=Lax, Secure según COOKIE_SECURE y Max-Age = SESSION_TTL_DAYS. */
export function setSessionCookie(
  res: Response,
  token: string,
  settings: CookieSettings,
): void {
  res.cookie(SESSION_COOKIE, token, {
    ...baseOptions(settings),
    maxAge: settings.ttlDays * 24 * 60 * 60 * 1000,
  });
}
