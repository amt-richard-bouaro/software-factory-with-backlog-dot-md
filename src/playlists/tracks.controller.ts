import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import type { Track } from './track.js';
import {
  addTrackSchema,
  moveTrackSchema,
  type AddTrack,
  type MoveTrack,
} from './tracks.schemas.js';
import { TracksService } from './tracks.service.js';

/**
 * A playlist's tracks. Read them with `GET /playlists/:id`. Any signed-in
 * user reaches these routes (`@Can.Anyone()`); `TracksService` checks the
 * playlist against `PlaylistPolicy`.
 */
@Can.Anyone()
@Controller('playlists/:id/tracks')
export class TracksController {
  constructor(private readonly tracks: TracksService) {}

  /** 201 with the new track, at `position` or at the end. */
  @Post()
  add(
    @Param('id') playlistId: string,
    @Body({ schema: addTrackSchema }) body: AddTrack,
  ): Promise<Track> {
    return this.tracks.add(playlistId, body);
  }

  /** Moves the track to `position`; 200 with the moved track. */
  @Patch(':trackId')
  move(
    @Param('id') playlistId: string,
    @Param('trackId') trackId: string,
    @Body({ schema: moveTrackSchema }) body: MoveTrack,
  ): Promise<Track> {
    return this.tracks.move(playlistId, trackId, body);
  }

  /** 204; the tracks after it move up one. */
  @Delete(':trackId')
  @HttpCode(204)
  remove(
    @Param('id') playlistId: string,
    @Param('trackId') trackId: string,
  ): Promise<void> {
    return this.tracks.remove(playlistId, trackId);
  }
}
