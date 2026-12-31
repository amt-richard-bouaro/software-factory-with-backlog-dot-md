import { Module } from '@nestjs/common';
import { PlaylistPolicy } from './playlist.policy.js';
import { PlaylistsController } from './playlists.controller.js';
import { PlaylistsRepository } from './playlists.repository.js';
import { PlaylistsService } from './playlists.service.js';
import { TracksController } from './tracks.controller.js';
import { TracksRepository } from './tracks.repository.js';
import { TracksService } from './tracks.service.js';

/**
 * Playlists: `/playlists` CRUD. `AuthorizationModule` finds `PlaylistPolicy`
 * here; inject `AuthorizationService` to check it. Other modules load the
 * caller's playlists through `PlaylistsService`.
 * Playlists: `/playlists` CRUD and `/playlists/:id/tracks`.
 * `AuthorizationModule` finds `PlaylistPolicy` here; inject
 * `AuthorizationService` to check it.
 */
@Module({
  controllers: [PlaylistsController, TracksController],
  providers: [
    PlaylistPolicy,
    PlaylistsRepository,
    PlaylistsService,
    TracksRepository,
    TracksService,
  ],
  exports: [PlaylistPolicy],
  controllers: [PlaylistsController],
  providers: [PlaylistPolicy, PlaylistsRepository, PlaylistsService],
  exports: [PlaylistPolicy, PlaylistsService],
})
export class PlaylistsModule {}
