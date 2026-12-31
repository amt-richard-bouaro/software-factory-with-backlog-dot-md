import { Module } from '@nestjs/common';
import { PlaylistsModule } from '../playlists/playlists.module.js';
import { ShareLinksController } from './share-links.controller.js';
import { ShareLinksRepository } from './share-links.repository.js';
import { ShareLinksService } from './share-links.service.js';

/**
 * Share links: `/playlists/:id/share-link` to create or revoke a playlist's
 * link. `ShareLinksService.findPlaylistIdByToken()` resolves a link's token.
 */
@Module({
  imports: [PlaylistsModule],
  controllers: [ShareLinksController],
  providers: [ShareLinksRepository, ShareLinksService],
  exports: [ShareLinksService],
})
export class ShareLinksModule {}
