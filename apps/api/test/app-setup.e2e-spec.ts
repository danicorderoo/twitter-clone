import {
  Body,
  Controller,
  Get,
  INestApplication,
  Post,
  Req,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsString, MaxLength } from 'class-validator';
import type { Request } from 'express';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { Public } from '../src/auth/public.decorator.js';
import { configureApp } from '../src/app.setup.js';

class EchoDto {
  @IsString()
  @MaxLength(10)
  text!: string;
}

/** Controller solo de test para ejercitar la configuración transversal por HTTP. */
@Public()
@Controller('echo')
class EchoController {
  @Post()
  echo(@Body() body: EchoDto): { text: string; isDto: boolean } {
    return { text: body.text, isDto: body instanceof EchoDto };
  }

  @Get('cookies')
  cookies(@Req() req: Request): Record<string, string> {
    return req.cookies as Record<string, string>;
  }
}

describe('Configuración transversal de la API', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [EchoController],
    }).compile();
    app = configureApp(
      moduleRef.createNestApplication<INestApplication<App>>(),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('publica las rutas bajo el prefijo /api', async () => {
    await request(app.getHttpServer())
      .post('/api/echo')
      .send({ text: 'hola' })
      .expect(201, {
        text: 'hola',
        isDto: true,
      });
    await request(app.getHttpServer())
      .post('/echo')
      .send({ text: 'hola' })
      .expect(404);
  });

  it('parsea las cookies de la request', async () => {
    await request(app.getHttpServer())
      .get('/api/echo/cookies')
      .set('Cookie', 'sid=abc123')
      .expect(200, { sid: 'abc123' });
  });

  it('responde 404 en formato único para rutas inexistentes', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/no-existe')
      .expect(404);
    expect(res.body).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Cannot GET /api/no-existe',
    });
  });

  it('rechaza con 400 propiedades no declaradas e inválidas, indicando los campos', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/echo')
      .send({ text: 'un texto demasiado largo', role: 'admin' })
      .expect(400);
    expect(res.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
    });
    expect(Object.keys(res.body.fields).sort()).toEqual(['role', 'text']);
  });
});
