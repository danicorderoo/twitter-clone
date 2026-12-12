import type { CookieOptions, Response } from 'express';

export const SESSION_COOKIE = 'sid';

function baseOptions(secure: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure, path: '/' };
}

/** Cookie de sesión: httpOnly, SameSite=Lax, Secure según COOKIE_SECURE y Max-Age = SESSION_TTL_DAYS. */
export function setSessionCookie(
  res: Response,
  token: string,
  { ttlDays, secure }: { ttlDays: number; secure: boolean },
): void {
  res.cookie(SESSION_COOKIE, token, {
    ...baseOptions(secure),
    maxAge: ttlDays * 24 * 60 * 60 * 1000,
  });
}

/** Expira la cookie en el navegador (mismos atributos con los que se emitió). */
export function clearSessionCookie(
  res: Response,
  { secure }: { secure: boolean },
): void {
  res.clearCookie(SESSION_COOKIE, baseOptions(secure));
}
