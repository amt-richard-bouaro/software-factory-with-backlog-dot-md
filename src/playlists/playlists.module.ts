import { Module } from '@nestjs/common';
import { PlaylistPolicy } from './playlist.policy.js';

/**
 * Playlists. `AuthorizationModule` finds `PlaylistPolicy` here; inject
 * `AuthorizationService` to check it.
 */
@Module({
  providers: [PlaylistPolicy],
  exports: [PlaylistPolicy],
})
export class PlaylistsModule {}
