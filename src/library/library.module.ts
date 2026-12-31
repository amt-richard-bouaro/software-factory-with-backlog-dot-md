import { Module } from '@nestjs/common';
import { ShareLinksModule } from '../share-links/share-links.module.js';
import { LibraryController } from './library.controller.js';
import { LibraryRepository } from './library.repository.js';
import { LibraryService } from './library.service.js';

/**
 * The user's library: `/library` lists their own playlists and the ones they
 * saved from someone else's share link; `/library/saved` saves, opens and
 * removes those.
 */
@Module({
  imports: [ShareLinksModule],
  controllers: [LibraryController],
  providers: [LibraryRepository, LibraryService],
})
export class LibraryModule {}
