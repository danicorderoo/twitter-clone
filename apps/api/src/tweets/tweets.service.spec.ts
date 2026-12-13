import { NotFoundException } from '@nestjs/common';
import type { StorageService } from '../media/storage.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TweetsService } from './tweets.service.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const IMAGE = '0b8f2a52-6f1e-4c3a-9b1d-2f6e8a1c4d5e.png';

function fakeStorage() {
  return {
    save: vi.fn().mockResolvedValue(IMAGE),
    remove: vi.fn().mockResolvedValue(undefined),
    open: vi.fn(),
  };
}

describe('TweetsService.remove', () => {
  it('si otra petición borró el tweet entre la lectura y el borrado, responde 404 y no resta tweetCount ni borra la imagen', async () => {
    const findUnique = vi
      .fn()
      .mockResolvedValue({ authorId: 'ana', imagePath: IMAGE });
    const deleteMany = vi.fn().mockResolvedValue({ count: 0 });
    const updateUser = vi.fn();
    const tx = { tweet: { deleteMany }, user: { update: updateUser } };
    const prisma = {
      tweet: { findUnique },
      $transaction: vi.fn((work: (client: typeof tx) => Promise<unknown>) =>
        work(tx),
      ),
    } as unknown as PrismaService;
    const storage = fakeStorage();

    await expect(
      new TweetsService(prisma, storage as unknown as StorageService).remove(
        'ana',
        'tweet-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: 'tweet-1', authorId: 'ana' },
    });
    expect(updateUser).not.toHaveBeenCalled();
    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('si el archivo no se puede borrar, el post igual queda borrado', async () => {
    const tx = {
      tweet: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
      user: { update: vi.fn() },
    };
    const prisma = {
      tweet: {
        findUnique: vi
          .fn()
          .mockResolvedValue({ authorId: 'ana', imagePath: IMAGE }),
      },
      $transaction: vi.fn((work: (client: typeof tx) => Promise<unknown>) =>
        work(tx),
      ),
    } as unknown as PrismaService;
    const storage = fakeStorage();
    storage.remove.mockRejectedValue(new Error('EBUSY'));

    await expect(
      new TweetsService(prisma, storage as unknown as StorageService).remove(
        'ana',
        'tweet-1',
      ),
    ).resolves.toBeUndefined();
    expect(storage.remove).toHaveBeenCalledWith(IMAGE);
  });
});

describe('TweetsService.create', () => {
  it('si la transacción falla, borra la imagen ya guardada y propaga el error', async () => {
    const failure = new Error('db down');
    const prisma = {
      $transaction: vi.fn().mockRejectedValue(failure),
    } as unknown as PrismaService;
    const storage = fakeStorage();

    await expect(
      new TweetsService(prisma, storage as unknown as StorageService).create(
        'ana',
        '',
        PNG,
      ),
    ).rejects.toBe(failure);
    expect(storage.save).toHaveBeenCalledWith(PNG, 'png');
    expect(storage.remove).toHaveBeenCalledWith(IMAGE);
  });
});
