CREATE TABLE "saved_playlists" (
	"user_id" uuid,
	"playlist_id" uuid,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "saved_playlists_pkey" PRIMARY KEY("user_id","playlist_id")
);
--> statement-breakpoint
CREATE INDEX "saved_playlists_playlist_id_idx" ON "saved_playlists" ("playlist_id");--> statement-breakpoint
ALTER TABLE "saved_playlists" ADD CONSTRAINT "saved_playlists_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "saved_playlists" ADD CONSTRAINT "saved_playlists_playlist_id_playlists_id_fkey" FOREIGN KEY ("playlist_id") REFERENCES "playlists"("id") ON DELETE CASCADE;