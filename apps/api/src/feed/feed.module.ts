import { Module } from '@nestjs/common';
import { FeedController } from './feed.controller.js';
import { FeedService } from './feed.service.js';

/** Feeds rankeados ("For you"). El timeline cronológico sigue en `TweetsModule`. */
@Module({
  controllers: [FeedController],
  providers: [FeedService],
})
export class FeedModule {}
