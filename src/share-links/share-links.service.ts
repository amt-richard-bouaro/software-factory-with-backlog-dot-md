import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { AuthorizationService } from '@nestjs/authorization';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { PlaylistPolicy } from '../playlists/playlist.policy.js';
import { PlaylistsService } from '../playlists/playlists.service.js';
import { newShareToken } from './share-link-token.js';
import { ShareLinksRepository } from './share-links.repository.js';
import type { SharedPlaylist } from './shared-playlist.js';

/** A share link as the API returns it, once, when it is created. */
export interface ShareLink {
  /** `<PUBLIC_URL>/shared/<token>`: anyone holding it may view the playlist. */
  url: string;
  createdAt: Date;
}

/**
 * Share links: one per playlist, granting read-only access to whoever holds
 * it. Only the owner may create or revoke one (`PlaylistPolicy.share`); a
 * playlist the caller may not view is a 404, one they may view but not share
 * a 403.
 */
@Injectable()
export class ShareLinksService {
  constructor(
    private readonly repository: ShareLinksRepository,
    private readonly playlists: PlaylistsService,
    private readonly authorization: AuthorizationService,
    private readonly context: AuthenticationContext,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * A new link for the playlist. Replaces the one it had, if any: the old
   * link stops working. Only the token's hash is stored, so this is the only
   * time the link can be read.
   */
  async create(playlistId: string): Promise<ShareLink> {
    const playlist = await this.authorizeShare(playlistId);
    const { token, hash } = newShareToken();
    const link = await this.repository.replace(playlist.id, hash);
    if (!link) throw new NotFoundException();
    return { url: this.urlFor(token), createdAt: link.createdAt };
  }

  /** Revokes the playlist's link, if it has one: the link stops working. */
  async revoke(playlistId: string): Promise<void> {
    const playlist = await this.authorizeShare(playlistId);
    await this.repository.delete(playlist.id);
  }

  /**
   * The playlist a token shares, read-only, for anyone holding the link:
   * 404 when the token is unknown, revoked or replaced. Doesn't need a
   * signed-in user.
   */
  async findSharedPlaylist(token: string): Promise<SharedPlaylist> {
    const playlist = await this.repository.findSharedPlaylist(token);
    if (!playlist) throw new NotFoundException();
    return playlist;
  }

  /**
   * The id of the playlist a token shares, or `null` when the token is
   * unknown, revoked or replaced. Doesn't need a signed-in user.
   */
  findPlaylistIdByToken(token: string): Promise<string | null> {
    return this.repository.findPlaylistIdByToken(token);
  }

  private async authorizeShare(playlistId: string) {
    // 404 unless the caller may view it.
    const playlist = await this.playlists.findOne(playlistId);
    await this.authorization.authorize(
      PlaylistPolicy,
      'share',
      this.context.requireUser(),
      playlist,
    );
    return playlist;
  }

  private urlFor(token: string): string {
    const base = this.config.get('PUBLIC_URL', { infer: true });
    return `${base}/shared/${token}`;
  }
}
