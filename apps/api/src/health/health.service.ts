import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { HealthResponse } from './dto/health.response.js';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponse> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', db: 'ok' };
    } catch (error) {
      this.logger.warn(
        `La base no responde: ${error instanceof Error ? error.message : String(error)}`,
      );
      return { status: 'error', db: 'down' };
    }
  }
}
