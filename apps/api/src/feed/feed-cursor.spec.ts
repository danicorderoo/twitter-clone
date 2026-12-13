import { BadRequestException } from '@nestjs/common';
import { decodeFeedCursor, encodeFeedCursor } from './feed-cursor.js';

const ID = '0b6f1c1e-1d2b-4c3a-9e8f-7a6b5c4d3e2f';
const raw = (value: unknown) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

describe('cursor del feed "For you"', () => {
  it('ida y vuelta conserva el instante, el puntaje exacto y el id', () => {
    const position = {
      asOf: new Date('2026-12-13T10:00:00.123Z'),
      score: 0.1234567890123456,
      id: ID,
    };

    expect(decodeFeedCursor(encodeFeedCursor(position))).toEqual(position);
  });

  it.each([
    ['no es JSON', 'nope'],
    ['no es un arreglo de 3', raw(['2026-12-13T10:00:00.000Z', ID])],
    ['fecha inválida', raw(['ayer', 0.5, ID])],
    ['puntaje no finito', raw(['2026-12-13T10:00:00.000Z', null, ID])],
    ['puntaje negativo', raw(['2026-12-13T10:00:00.000Z', -1, ID])],
    ['id que no es uuid', raw(['2026-12-13T10:00:00.000Z', 0.5, 'x'])],
  ])('rechaza un cursor que no emitió el servidor (%s)', (_case, cursor) => {
    expect(() => decodeFeedCursor(cursor)).toThrow(BadRequestException);
  });
});
