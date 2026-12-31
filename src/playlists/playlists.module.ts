import { Module } from '@nestjs/common';
import { PlaylistPolicy } from './playlist.policy.js';
import { PlaylistsController } from './playlists.controller.js';
import { PlaylistsRepository } from './playlists.repository.js';
import { PlaylistsService } from './playlists.service.js';

/**
 * Playlists: `/playlists` CRUD. `AuthorizationModule` finds `PlaylistPolicy`
 * here; inject `AuthorizationService` to check it.
 */
@Module({
  controllers: [PlaylistsController],
  providers: [PlaylistPolicy, PlaylistsRepository, PlaylistsService],
  exports: [PlaylistPolicy],
})
export class PlaylistsModule {}
