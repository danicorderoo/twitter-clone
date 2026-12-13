import type { ExecutionContext } from '@nestjs/common';
import { currentUserFromContext } from './current-user.decorator.js';

const contextWith = (user: unknown) =>
  ({
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  }) as unknown as ExecutionContext;

describe('@CurrentUser()', () => {
  it('devuelve el usuario que adjuntó el guard', () => {
    const user = { id: 'u1', username: 'ana' };
    expect(currentUserFromContext(contextWith(user))).toBe(user);
  });

  it('sin usuario (endpoint público mal anotado) responde 401 en vez de seguir con undefined', () => {
    expect(() => currentUserFromContext(contextWith(undefined))).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({ code: 'UNAUTHORIZED' }),
      }),
    );
  });
});
