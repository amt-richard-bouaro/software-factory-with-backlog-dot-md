import { Injectable, NotFoundException } from '@nestjs/common';
import { PlaylistsService } from './playlists.service.js';
import type { Track } from './track.js';
import type { AddTrack, MoveTrack } from './tracks.schemas.js';
import { TracksRepository } from './tracks.repository.js';

/**
 * Adding, removing and reordering a playlist's tracks: changes to the
 * playlist, so the caller needs `PlaylistPolicy`'s `update` (404 if they may
 * not see the playlist, 403 if they may only see it).
 */
@Injectable()
export class TracksService {
  constructor(
    private readonly playlists: PlaylistsService,
    private readonly repository: TracksRepository,
  ) {}

  async add(playlistId: string, body: AddTrack): Promise<Track> {
    const playlist = await this.playlists.findEditable(playlistId);
    const { position, ...values } = body;
    const track = await this.repository.add(playlist.id, values, position);
    // The playlist was deleted since it was loaded.
    if (!track) throw new NotFoundException();
    return track;
  }

  async move(
    playlistId: string,
    trackId: string,
    body: MoveTrack,
  ): Promise<Track> {
    const playlist = await this.playlists.findEditable(playlistId);
    const track = await this.repository.move(
      playlist.id,
      trackId,
      body.position,
    );
    if (!track) throw new NotFoundException();
    return track;
  }

  async remove(playlistId: string, trackId: string): Promise<void> {
    const playlist = await this.playlists.findEditable(playlistId);
    if (!(await this.repository.remove(playlist.id, trackId))) {
      throw new NotFoundException();
    }
  }
}
