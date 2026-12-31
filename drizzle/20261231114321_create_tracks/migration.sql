CREATE TABLE "tracks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"playlist_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"title" text NOT NULL,
	"artist" text NOT NULL,
	"album" text,
	"duration_seconds" integer NOT NULL,
	"external_url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tracks_playlist_id_position_key" UNIQUE("playlist_id","position") DEFERRABLE INITIALLY DEFERRED,
	CONSTRAINT "tracks_position_check" CHECK ("position" >= 0),
	CONSTRAINT "tracks_duration_seconds_check" CHECK ("duration_seconds" > 0)
);
--> statement-breakpoint
ALTER TABLE "tracks" ADD CONSTRAINT "tracks_playlist_id_playlists_id_fkey" FOREIGN KEY ("playlist_id") REFERENCES "playlists"("id") ON DELETE CASCADE;