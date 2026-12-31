import { Module } from '@nestjs/common';
import { PlaylistsModule } from '../playlists/playlists.module.js';
import { ShareLinksController } from './share-links.controller.js';
import { ShareLinksRepository } from './share-links.repository.js';
import { ShareLinksService } from './share-links.service.js';
import { SharedPlaylistsController } from './shared-playlists.controller.js';

/**
 * Share links: `/playlists/:id/share-link` to create or revoke a playlist's
 * link, and the public `/shared/:token` that the link opens.
 * `ShareLinksService.findPlaylistIdByToken()` resolves a link's token.
 */
@Module({
  imports: [PlaylistsModule],
  controllers: [ShareLinksController, SharedPlaylistsController],
  providers: [ShareLinksRepository, ShareLinksService],
  exports: [ShareLinksService],
})
export class ShareLinksModule {}
