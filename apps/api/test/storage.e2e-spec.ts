import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import {
  DbStorage,
  LocalDiskStorage,
  type StorageService,
} from '../src/media/storage.service.js';
import { resetDb, testPrisma } from './helpers/db.js';

const bytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0xff, 0x10]);
const read = (stream: Readable | null) =>
  stream ? buffer(stream) : Promise.resolve(null);

/**
 * Contrato de `StorageService`: los dos drivers (disco y base) se comportan igual, así los
 * servicios y el controller no saben dónde viven las imágenes.
 */
describe.each([
  {
    driver: 'disk',
    setup: () => {
      const dir = mkdtempSync(join(tmpdir(), 'pulse-storage-'));
      return {
        storage: new LocalDiskStorage(dir) as StorageService,
        cleanup: () => rmSync(dir, { recursive: true, force: true }),
      };
    },
  },
  {
    driver: 'db',
    setup: () => ({
      storage: new DbStorage(testPrisma()) as StorageService,
      cleanup: () => undefined,
    }),
  },
])('StorageService ($driver)', ({ setup }) => {
  let storage: StorageService;
  let cleanup: () => void;

  beforeAll(() => ({ storage, cleanup } = setup()));
  beforeEach(resetDb);
  afterAll(() => cleanup());

  it('guarda con un nombre uuid.ext nuevo y devuelve los mismos bytes', async () => {
    const a = await storage.save(bytes, 'png');
    const b = await storage.save(bytes, 'webp');

    expect(a).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(b).toMatch(/^[0-9a-f-]{36}\.webp$/);
    expect(a.split('.')[0]).not.toBe(b.split('.')[0]);
    expect(await read(await storage.open(a))).toEqual(bytes);
  });

  it('open devuelve null si el archivo no existe', async () => {
    expect(
      await storage.open('00000000-0000-0000-0000-000000000000.png'),
    ).toBeNull();
  });

  it('open rechaza nombres que no generó save (rutas, extensiones ajenas)', async () => {
    const name = await storage.save(bytes, 'png');
    for (const bad of [
      `../${name}`,
      `x/${name}`,
      'secret.txt',
      name.replace('.png', ''),
    ]) {
      expect(await storage.open(bad)).toBeNull();
    }
  });

  it('remove borra y es idempotente; con nombres inválidos no hace nada', async () => {
    const keep = await storage.save(bytes, 'gif');
    const gone = await storage.save(bytes, 'jpg');

    await storage.remove(gone);
    await storage.remove(gone);
    await storage.remove('../etc/passwd');

    expect(await storage.open(gone)).toBeNull();
    expect(await read(await storage.open(keep))).toEqual(bytes);
  });
});
