import { Controller, Get, Header, Param } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import { ShareRateLimit } from '../rate-limit/rate-limits.js';
import { ShareLinksService } from './share-links.service.js';
import type { SharedPlaylist } from './shared-playlist.js';

/**
 * What a share link opens. Public: holding the token is the permission, so
 * no account is needed.
 */
@Public()
@Controller('shared')
export class SharedPlaylistsController {
  constructor(private readonly shareLinks: ShareLinksService) {}

  /** The shared playlist, read-only; 404 for an unknown or revoked token. */
  @Get(':token')
  // Limited per IP: a token can't be guessed, but don't let anyone try.
  @ShareRateLimit()
  // Revoking must take effect at once: no cache may keep serving the link.
  @Header('Cache-Control', 'no-store')
  findOne(@Param('token') token: string): Promise<SharedPlaylist> {
    return this.shareLinks.findSharedPlaylist(token);
  }
}
