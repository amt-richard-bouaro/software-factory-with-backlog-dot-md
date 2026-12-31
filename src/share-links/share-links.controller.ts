import {
  Controller,
  Delete,
  Header,
  HttpCode,
  Param,
  Post,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import { ShareLinksService, type ShareLink } from './share-links.service.js';

/**
 * A playlist's share link. Any signed-in user reaches these routes
 * (`@Can.Anyone()`); `ShareLinksService` lets only the owner through.
 */
@Can.Anyone()
@Controller('playlists/:id/share-link')
export class ShareLinksController {
  constructor(private readonly shareLinks: ShareLinksService) {}

  /** 201 with a new link, replacing any the playlist had. Owner only. */
  @Post()
  // The URL is a credential: keep it out of caches.
  @Header('Cache-Control', 'no-store')
  create(@Param('id') id: string): Promise<ShareLink> {
    return this.shareLinks.create(id);
  }

  /** Revokes the link (204), also when there is none. Owner only. */
  @Delete()
  @HttpCode(204)
  revoke(@Param('id') id: string): Promise<void> {
    return this.shareLinks.revoke(id);
  }
}
