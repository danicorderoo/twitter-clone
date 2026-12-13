import { type NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE = 'sid';
const AUTH_PAGES = new Set(['/login', '/register']);

/**
 * Redirecciones por presencia de la cookie de sesión (no la valida: eso lo hace la API, y un
 * 401 manda a /login). Sin cookie → /login; con cookie en /login, /register o / → /home.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);
  const isAuthPage = AUTH_PAGES.has(pathname);

  if (!hasSession && !isAuthPage) return NextResponse.redirect(new URL('/login', request.url));
  if (hasSession && (isAuthPage || pathname === '/'))
    return NextResponse.redirect(new URL('/home', request.url));
  return NextResponse.next();
}

export const config = {
  // Todo menos la API (la reenvía el rewrite), los assets de Next y los archivos estáticos
  // (incluido el manifest de la PWA, que el navegador pide sin sesión).
  matcher: [
    '/((?!api/|_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|webmanifest)$).*)',
  ],
};
