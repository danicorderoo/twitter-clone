import { BadRequestException } from '@nestjs/common';
import type { StorageService } from '../media/storage.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { UsersService } from './users.service.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
const NEW = '11111111-1111-4111-8111-111111111111.png';
const OLD = '22222222-2222-4222-8222-222222222222.png';

const user = {
  id: 'ana',
  username: 'ana',
  displayName: 'Ana',
  bio: '',
  avatarPath: NEW,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  followerCount: 0,
  followingCount: 0,
  tweetCount: 0,
};

function setup({
  previous = null as string | null,
  update = vi.fn().mockResolvedValue(user),
  remove = vi.fn().mockResolvedValue(undefined),
} = {}) {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ avatar_path: previous }]),
    user: { update },
  };
  const prisma = {
    $transaction: vi.fn((work: (client: typeof tx) => Promise<unknown>) =>
      work(tx),
    ),
  } as unknown as PrismaService;
  const storage = {
    save: vi.fn().mockResolvedValue(NEW),
    remove,
    open: vi.fn(),
  };
  const service = new UsersService(
    prisma,
    storage as unknown as StorageService,
  );
  return { service, storage, update };
}

describe('UsersService.updateAvatar', () => {
  it('guarda el archivo nuevo, lo asigna y borra el anterior', async () => {
    const { service, storage, update } = setup({ previous: OLD });

    const profile = await service.updateAvatar('ana', PNG);

    expect(storage.save).toHaveBeenCalledWith(PNG, 'png');
    expect(update).toHaveBeenCalledWith({
      where: { id: 'ana' },
      data: { avatarPath: NEW },
    });
    expect(storage.remove).toHaveBeenCalledWith(OLD);
    expect(storage.remove).not.toHaveBeenCalledWith(NEW);
    expect(profile.avatarUrl).toBe(`/api/media/${NEW}`);
  });

  it('sin avatar anterior no borra nada', async () => {
    const { service, storage } = setup();

    await service.updateAvatar('ana', PNG);

    expect(storage.remove).not.toHaveBeenCalled();
  });

  it('si la base falla, borra el archivo nuevo, conserva el anterior y propaga el error', async () => {
    const failure = new Error('db caída');
    const { service, storage } = setup({
      previous: OLD,
      update: vi.fn().mockRejectedValue(failure),
    });

    await expect(service.updateAvatar('ana', PNG)).rejects.toBe(failure);

    expect(storage.remove).toHaveBeenCalledWith(NEW);
    expect(storage.remove).not.toHaveBeenCalledWith(OLD);
  });

  it('si no se puede borrar el archivo anterior, el avatar igual queda actualizado', async () => {
    const { service } = setup({
      previous: OLD,
      remove: vi.fn().mockRejectedValue(new Error('EACCES')),
    });

    await expect(service.updateAvatar('ana', PNG)).resolves.toMatchObject({
      avatarUrl: `/api/media/${NEW}`,
    });
  });

  it('un archivo que no es imagen responde INVALID_IMAGE sin guardar nada', async () => {
    const { service, storage } = setup();

    const error = await service
      .updateAvatar('ana', Buffer.from('<svg/>'))
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({
      code: 'INVALID_IMAGE',
    });
    expect(storage.save).not.toHaveBeenCalled();
  });
});
