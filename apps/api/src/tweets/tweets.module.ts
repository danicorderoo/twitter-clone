import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { MediaModule } from '../media/media.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { TimelineController } from './timeline.controller.js';
import { TimelineService } from './timeline.service.js';
import { ThreadService } from './thread.service.js';
import { TrendingService } from './trending.service.js';
import { TweetsController } from './tweets.controller.js';
import { TweetsService } from './tweets.service.js';

@Module({
  imports: [MediaModule, EventsModule, NotificationsModule],
  controllers: [TweetsController, TimelineController],
  providers: [TweetsService, TimelineService, TrendingService, ThreadService],
  exports: [TweetsService],
})
export class TweetsModule {}
