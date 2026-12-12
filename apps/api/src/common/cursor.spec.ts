import { BadRequestException } from '@nestjs/common';
import { decodeCursor, encodeCursor, keysetBefore } from './cursor.js';

const position = {
  createdAt: new Date('2026-12-12T10:00:00.123Z'),
  id: '7b0b2c1e-3f0a-4d2b-9a51-2f3c4d5e6f70',
};

describe('cursor', () => {
  it('ida y vuelta conserva createdAt (con milisegundos) e id', () => {
    const cursor = encodeCursor(position);

    expect(cursor).toMatch(/^[A-Za-z0-9_-]+$/); // base64url, seguro en la query string
    expect(decodeCursor(cursor)).toEqual(position);
  });

  it.each([
    ['basura', 'no-es-un-cursor'],
    ['JSON que no es un par', Buffer.from('{"a":1}').toString('base64url')],
    [
      'fecha inválida',
      Buffer.from(JSON.stringify(['ayer', position.id])).toString('base64url'),
    ],
    [
      'id que no es uuid',
      Buffer.from(
        JSON.stringify([position.createdAt.toISOString(), '1']),
      ).toString('base64url'),
    ],
    ['vacío', ''],
  ])(
    'rechaza un cursor inválido (%s) con 400 INVALID_CURSOR',
    (_caso, cursor) => {
      expect(() => decodeCursor(cursor)).toThrow(BadRequestException);
      try {
        decodeCursor(cursor);
      } catch (error) {
        expect((error as BadRequestException).getResponse()).toMatchObject({
          code: 'INVALID_CURSOR',
        });
      }
    },
  );

  it('keysetBefore arma la condición (createdAt, id) < cursor', () => {
    expect(keysetBefore(position)).toEqual({
      OR: [
        { createdAt: { lt: position.createdAt } },
        { createdAt: position.createdAt, id: { lt: position.id } },
      ],
    });
  });
});
