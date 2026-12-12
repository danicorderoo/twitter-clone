import type { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.js';
import { PrismaService } from './prisma.service.js';

describe('PrismaService', () => {
  it('toma DATABASE_URL de la configuración y se desconecta al cerrar el módulo', async () => {
    const config = {
      get: vi.fn().mockReturnValue('postgresql://u:p@127.0.0.1:1/x_test'),
    };
    const service = new PrismaService(
      config as unknown as ConfigService<Env, true>,
    );
    const disconnect = vi.spyOn(service, '$disconnect');

    await service.onModuleDestroy();

    expect(config.get).toHaveBeenCalledWith('DATABASE_URL', { infer: true });
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
