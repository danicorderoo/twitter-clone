// @vitest-environment node
import { getRedirectUrl, unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { config, proxy } from './proxy';

const ORIGIN = 'http://localhost:3000';

function requestTo(path: string, { session = false } = {}) {
  return new NextRequest(
    `${ORIGIN}${path}`,
    session ? { headers: { cookie: 'sid=token' } } : undefined,
  );
}

describe('proxy de sesión', () => {
  it.each(['/home', '/', '/ana', '/settings/profile'])(
    'sin cookie, %s redirige a /login',
    (path) => {
      expect(getRedirectUrl(proxy(requestTo(path)))).toBe(`${ORIGIN}/login`);
    },
  );

  it.each(['/login', '/register'])('sin cookie, %s se muestra', (path) => {
    expect(getRedirectUrl(proxy(requestTo(path)))).toBeNull();
  });

  it.each(['/login', '/register', '/'])('con cookie, %s redirige a /home', (path) => {
    expect(getRedirectUrl(proxy(requestTo(path, { session: true })))).toBe(`${ORIGIN}/home`);
  });

  it('con cookie, las rutas privadas se muestran (la validez real la decide la API)', () => {
    expect(getRedirectUrl(proxy(requestTo('/home', { session: true })))).toBeNull();
  });

  it.each([
    ['/api/auth/me', false],
    ['/_next/static/chunk.js', false],
    ['/_next/image', false],
    ['/favicon.ico', false],
    ['/avatar.png', false],
    // Lo pide el navegador sin sesión (instalar desde /login): no se redirige.
    ['/manifest.webmanifest', false],
    ['/icons/icon-192.png', false],
    ['/home', true],
    ['/login', true],
  ])('%s pasa por el proxy: %s', (url, expected) => {
    expect(unstable_doesMiddlewareMatch({ config, url })).toBe(expected);
  });
});
