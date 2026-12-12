import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from '../auth/public.decorator.js';
import { HealthResponse } from './dto/health.response.js';
import { HealthService } from './health.service.js';

// Público: lo consultan balanceadores y monitores sin sesión.
@Public()
@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  /**
   * El 503 lleva el mismo cuerpo de estado (no el formato de error): es un reporte
   * de salud que leen balanceadores y monitores, no un error de la request.
   */
  @Get()
  @ApiOperation({ summary: 'Estado de la API y de la base de datos' })
  @ApiOkResponse({ type: HealthResponse })
  @ApiServiceUnavailableResponse({
    type: HealthResponse,
    description: 'La base no responde',
  })
  async check(
    @Res({ passthrough: true }) res: Response,
  ): Promise<HealthResponse> {
    const result = await this.health.check();
    if (result.db === 'down') res.status(HttpStatus.SERVICE_UNAVAILABLE);
    return result;
  }
}
