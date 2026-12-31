import { Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticationContext } from '@nestjs/authentication';
import { AuthorizationService } from '@nestjs/authorization';
import type { User } from '../users/user.js';
import type { Playlist } from './playlist.js';
import { PlaylistPolicy } from './playlist.policy.js';
import type { CreatePlaylist, UpdatePlaylist } from './playlists.schemas.js';
import { PlaylistsRepository } from './playlists.repository.js';

/**
 * Playlists of the signed-in user. Every record check goes through
 * `PlaylistPolicy`: a playlist the caller may not view is a 404, as if it
 * didn't exist, so private playlists don't reveal that they exist.
 */
@Injectable()
export class PlaylistsService {
  constructor(
    private readonly repository: PlaylistsRepository,
    private readonly authorization: AuthorizationService,
    private readonly context: AuthenticationContext,
  ) {}

  /** A new playlist, private to the caller. */
  create(body: CreatePlaylist): Promise<Playlist> {
    const user = this.context.requireUser();
    return this.repository.create(user.id, body);
  }

  /** The caller's own playlists, newest first. */
  list(): Promise<Playlist[]> {
    const user = this.context.requireUser();
    return this.repository.findByOwner(user.id);
  }

  findOne(id: string): Promise<Playlist> {
    return this.findVisible(this.context.requireUser(), id);
  }

  async update(id: string, changes: UpdatePlaylist): Promise<Playlist> {
    const user = this.context.requireUser();
    const playlist = await this.findVisible(user, id);
    await this.authorization.authorize(
      PlaylistPolicy,
      'update',
      user,
      playlist,
    );
    // Deleted since it was loaded: gone, like any missing playlist.
    const updated = await this.repository.update(playlist.id, changes);
    if (!updated) throw new NotFoundException();
    return updated;
  }

  async remove(id: string): Promise<void> {
    const user = this.context.requireUser();
    const playlist = await this.findVisible(user, id);
    await this.authorization.authorize(
      PlaylistPolicy,
      'delete',
      user,
      playlist,
    );
    if (!(await this.repository.delete(playlist.id))) {
      throw new NotFoundException();
    }
  }

  /** The playlist, if it exists and the user may see it; 404 otherwise. */
  private async findVisible(user: User, id: string): Promise<Playlist> {
    const playlist = await this.repository.findById(id);
    if (
      !playlist ||
      !(await this.authorization.can(PlaylistPolicy, 'view', user, playlist))
    ) {
      throw new NotFoundException();
    }
    return playlist;
  }
}
