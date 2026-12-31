import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import type { SharedPlaylist } from '../share-links/shared-playlist.js';
import type { LibraryPlaylist } from './library-playlist.js';
import { savePlaylistSchema, type SavePlaylist } from './library.schemas.js';
import { LibraryService } from './library.service.js';

/**
 * The caller's library. Any signed-in user reaches these routes
 * (`@Can.Anyone()`); `LibraryService` only ever reads the caller's own
 * entries, and a saved playlist only through its live share link.
 */
@Can.Anyone()
@Controller('library')
export class LibraryController {
  constructor(private readonly library: LibraryService) {}

  /** Owned and saved playlists, newest first, each marked `owned`. */
  @Get()
  // Revoking a link must drop saved playlists at once, caches included.
  @Header('Cache-Control', 'no-store')
  list(): Promise<LibraryPlaylist[]> {
    return this.library.list();
  }

  /** 201: saves the playlist a share link opens to the caller's library. */
  @Post('saved')
  save(
    @Body({ schema: savePlaylistSchema }) body: SavePlaylist,
  ): Promise<LibraryPlaylist> {
    return this.library.save(body.token);
  }

  /** A saved playlist, read-only; 404 once its link is revoked or replaced. */
  @Get('saved/:id')
  @Header('Cache-Control', 'no-store')
  findSaved(@Param('id') id: string): Promise<SharedPlaylist> {
    return this.library.findSaved(id);
  }

  /** Removes a saved playlist from the library (204), also if it isn't there. */
  @Delete('saved/:id')
  @HttpCode(204)
  remove(@Param('id') id: string): Promise<void> {
    return this.library.remove(id);
  }
}
