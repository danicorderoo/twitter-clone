import { Module } from '@nestjs/common';
import { FollowsController } from './follows.controller.js';
import { FollowsService } from './follows.service.js';
import { LikesController } from './likes.controller.js';
import { LikesService } from './likes.service.js';

@Module({
  controllers: [FollowsController, LikesController],
  providers: [FollowsService, LikesService],
})
export class SocialModule {}
