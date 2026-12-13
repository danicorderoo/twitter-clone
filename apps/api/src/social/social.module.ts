import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { FollowListsController } from './follow-lists.controller.js';
import { FollowListsService } from './follow-lists.service.js';
import { FollowsController } from './follows.controller.js';
import { FollowsService } from './follows.service.js';
import { LikesController } from './likes.controller.js';
import { LikesService } from './likes.service.js';

@Module({
  imports: [NotificationsModule],
  controllers: [FollowsController, LikesController, FollowListsController],
  providers: [FollowsService, LikesService, FollowListsService],
})
export class SocialModule {}
