import { Module } from '@nestjs/common';
import { TimelineController } from './timeline.controller.js';
import { TimelineService } from './timeline.service.js';
import { TweetsController } from './tweets.controller.js';
import { TweetsService } from './tweets.service.js';

@Module({
  controllers: [TweetsController, TimelineController],
  providers: [TweetsService, TimelineService],
  exports: [TweetsService],
})
export class TweetsModule {}
