import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from './auth/auth.module.js';
import { FeedModule } from './feed/feed.module.js';
import { EventsModule } from './events/events.module.js';
import { envFilePaths, validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { SocialModule } from './social/social.module.js';
import { TweetsModule } from './tweets/tweets.module.js';
import { MediaModule } from './media/media.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      envFilePath: envFilePaths,
      validate: validateEnv,
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    TweetsModule,
    FeedModule,
    EventsModule,
    MediaModule,
    SocialModule,
    NotificationsModule,
    UsersModule,
  ],
})
export class AppModule {}
