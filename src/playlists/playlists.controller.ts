import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Can } from '@nestjs/authorization';
import type { Playlist } from './playlist.js';
import {
  createPlaylistSchema,
  updatePlaylistSchema,
  type CreatePlaylist,
  type UpdatePlaylist,
} from './playlists.schemas.js';
import { PlaylistsService } from './playlists.service.js';

/**
 * Any signed-in user reaches these routes (`@Can.Anyone()`); `PlaylistsService`
 * checks each playlist against `PlaylistPolicy`.
 */
@Can.Anyone()
@Controller('playlists')
export class PlaylistsController {
  constructor(private readonly playlists: PlaylistsService) {}

  /** 201 with a new playlist, private to the caller. */
  @Post()
  create(
    @Body({ schema: createPlaylistSchema }) body: CreatePlaylist,
  ): Promise<Playlist> {
    return this.playlists.create(body);
  }

  /** The caller's playlists, newest first. */
  @Get()
  list(): Promise<Playlist[]> {
    return this.playlists.list();
  }

  /** 404 unless the playlist exists and the caller may see it. */
  @Get(':id')
  findOne(@Param('id') id: string): Promise<Playlist> {
    return this.playlists.findOne(id);
  }

  /** Rename or change the description: owner only. */
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body({ schema: updatePlaylistSchema }) body: UpdatePlaylist,
  ): Promise<Playlist> {
    return this.playlists.update(id, body);
  }

  /** Owner only; 204. */
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string): Promise<void> {
    return this.playlists.remove(id);
  }
}
