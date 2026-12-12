import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import { TweetsService } from './tweets.service.js';

describe('TweetsService.remove', () => {
  it('si otra petición borró el tweet entre la lectura y el borrado, responde 404 y no resta tweetCount', async () => {
    const findUnique = vi.fn().mockResolvedValue({ authorId: 'ana' });
    const deleteMany = vi.fn().mockResolvedValue({ count: 0 });
    const updateUser = vi.fn();
    const tx = { tweet: { deleteMany }, user: { update: updateUser } };
    const prisma = {
      tweet: { findUnique },
      $transaction: vi.fn((work: (client: typeof tx) => Promise<unknown>) =>
        work(tx),
      ),
    } as unknown as PrismaService;

    await expect(
      new TweetsService(prisma).remove('ana', 'tweet-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: 'tweet-1', authorId: 'ana' },
    });
    expect(updateUser).not.toHaveBeenCalled();
  });
});
