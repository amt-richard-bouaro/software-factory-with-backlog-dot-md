<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Database

The app uses PostgreSQL through Drizzle ORM (`@nestjs/drizzle`). A local
PostgreSQL runs in Docker:

```bash
$ cp .env.example .env   # DATABASE_URL already points at the local database
$ npm run db:up          # start PostgreSQL (docker compose) and wait until it's ready
$ npm run db:migrate     # apply the migrations in drizzle/
$ npm run db:down        # stop it; the data stays in the postgres-data volume
```

If port 5432 is taken, set `POSTGRES_PORT` in `.env` and change the port in
`DATABASE_URL` to match.

Tables are defined in `src/db/schema.ts`. After changing it:

```bash
$ npm run db:generate -- --name=<what-changed>   # writes drizzle/<timestamp>_<name>/migration.sql
$ npm run db:migrate                              # applies it to DATABASE_URL
```

Read and commit the generated SQL. The app doesn't migrate on startup: run
`npm run db:migrate` as a release step before starting a new version.

Inject the database in any provider:

```ts
constructor(@InjectDrizzle() private readonly db: Database) {} // Database from src/db/database.ts
```

Tests use their own throwaway database, so they need neither Docker nor
`DATABASE_URL`: `createTestDatabase()` (`test/utils/test-database.ts`) starts
an in-memory PostgreSQL (PGlite) with the migrations applied. Swap it in with
`.overrideProvider(getDrizzleToken()).useValue(testDb.db)`.

## Authentication

Email and password accounts with server-side session cookies, built on
`@nestjs/authentication` (`src/auth/`):

| Endpoint | Does |
| --- | --- |
| `POST /auth/sign-up` `{ email, password, displayName? }` | Creates the user (201); 409 if the email is taken. Doesn't sign in. |
| `POST /auth/sign-in` `{ email, password }` | Sets the `__Host-sid` session cookie (200); 401 `Invalid email or password` otherwise. |
| `POST /auth/sign-out` | Ends the session and clears the cookie (204); 401 without a session. |
| `GET /auth/me` | The signed-in user, or 401. |

`displayName` is optional: trimmed, up to 50 characters, and `null` (or an
empty string, or leaving it out) means none. It is what other people see of a
user, e.g. on a shared playlist, instead of the email.

Read the user with `@CurrentUser()`, or `AuthenticationContext.requireUser()`
in a service. Sessions live in the `sessions` table, so they
survive restarts; the cookie holds a random token and the table only its
SHA-256. The cookie is `Secure`: browsers accept it from `http://localhost`,
but on plain HTTP on another host set `session: { cookie: { secure: false } }`
in `src/auth/auth.module.ts` (the cookie is then named `sid`).

## Authorization

Every route is closed by default: `@nestjs/authentication`'s global guard
answers 401 to a caller who isn't signed in, then `@nestjs/authorization`'s
global guard answers 403 on any handler that declares no check. Each handler
declares one of:

| Decorator | Who reaches the handler |
| --- | --- |
| `@Public()` | Anyone, signed in or not (sign-up, sign-in). |
| `@Can.Anyone()` | Any signed-in user. The service must then check the records it touches. |
| `@Can(Policy, 'ability')` | Signed-in users the policy allows; 403 for the rest. |

Record checks live in services, with policies from `src/**/*.policy.ts`.
`PlaylistPolicy` lets only a playlist's owner view, update or delete it.
`PlaylistsService` answers 404 for a playlist the caller may not view, so a
private playlist doesn't reveal that it exists, and 403 for one they may view
but not change:

```ts
const user = this.context.requireUser();                  // AuthenticationContext
const playlist = await this.repository.findById(id);
if (!playlist || !(await this.authorization.can(PlaylistPolicy, 'view', user, playlist))) {
  throw new NotFoundException();                          // 404 first
}
await this.authorization.authorize(PlaylistPolicy, 'update', user, playlist); // 403 otherwise
```

At startup the authorization guard logs every handler that declares no check;
that list should be empty.

## Playlists

Every playlist route needs a signed-in user (401 otherwise). A playlist is
private to its owner (`src/playlists/`):

| Endpoint | Does |
| --- | --- |
| `POST /playlists` `{ name, description? }` | Creates a playlist owned by the caller (201). |
| `GET /playlists` | The caller's playlists, newest first. |
| `GET /playlists/:id` | The playlist with its `tracks` in order; 404 if it doesn't exist or isn't the caller's. |
| `PATCH /playlists/:id` `{ name?, description? }` | Renames it or changes the description (200); owner only, 404 for anyone else. |
| `DELETE /playlists/:id` | Deletes it (204); owner only, 404 for anyone else. |

`name` is trimmed and 1–100 characters. `description` is up to 1000
characters; `null` or an empty string clears it. A PATCH needs at least one of
the two. Bad input answers 400.

### Tracks

Changing a playlist's tracks needs the same right as renaming it (owner only
for now): 404 if the caller can't see the playlist, 403 if they can see but not
change it. Each change moves the playlist's `updatedAt`.

| Endpoint | Does |
| --- | --- |
| `POST /playlists/:id/tracks` `{ title, artist, album?, durationSeconds, externalUrl, position? }` | Adds a track (201) at `position`, moving the tracks from there on down one; at the end when `position` is left out or past the end. |
| `PATCH /playlists/:id/tracks/:trackId` `{ position }` | Moves the track (200, the moved track); past the end means last. |
| `DELETE /playlists/:id/tracks/:trackId` | Removes the track (204); the tracks after it move up one. |

`position` is 0-based, and a playlist's tracks are always at 0..n-1.
`title` and `artist` are trimmed and 1–200 characters; `album` is up to 200
(`null` or empty means none); `durationSeconds` is a whole number from 1 to
86400; `externalUrl` is an `http(s)` URL of up to 2048 characters.

Each change runs in one transaction that first locks the playlist's row, so
concurrent changes to the same playlist apply one after another. The
`(playlist_id, position)` unique constraint is `DEFERRABLE INITIALLY DEFERRED`
(added by hand in the migration, as Drizzle can't declare it): shifts are
checked at commit, and two tracks can never be stored at the same position.

## Share links

An owner can share a playlist read-only through a link (`src/share-links/`).
Both routes need a signed-in user (401) and answer 404 for a playlist the
caller may not view, 403 for one they may view but not share
(`PlaylistPolicy.share`: owner only):

| Endpoint | Does |
| --- | --- |
| `POST /playlists/:id/share-link` | 201 `{ url, createdAt }`, `url` being `<PUBLIC_URL>/shared/<token>`. Replaces the playlist's link, if it had one: the old link stops working. |
| `DELETE /playlists/:id/share-link` | Revokes the link (204), also when there is none: it stops working. |

Revoking or replacing a link also takes the playlist out of every library it
was saved to from that link (see [Library](#library)).

A playlist has at most one link. The token is 32 random bytes from
`node:crypto` (43 base64url characters), unrelated to the playlist id; the
`share_links` table stores only its SHA-256, so the link can be read only in
the POST response. Lost it? Create a new one. Links don't expire, and go with
their playlist. `ShareLinksService.findPlaylistIdByToken()` resolves a token.

### Opening a share link

| Endpoint | Does |
| --- | --- |
| `GET /shared/:token` | The shared playlist, read-only (200), to anyone: no account needed (`@Public()`). 404 for an unknown, revoked or replaced token, or once the playlist is deleted. |

```json
{
  "name": "Road trip",
  "description": "For the long drive",
  "owner": { "displayName": "Ann Lee" },
  "tracks": [
    { "position": 0, "title": "First", "artist": "Someone", "album": null, "durationSeconds": 200, "externalUrl": "https://example.com/track" }
  ]
}
```

The response is a whitelist (`SharedPlaylist` in
`src/share-links/shared-playlist.ts`): no ids, no timestamps and never the
owner's email. `owner.displayName` is `null` when the owner hasn't set one.
It is sent with `Cache-Control: no-store`, so a revoked link stops working at
once rather than living on in a cache. It always shows the playlist as it is
now.

`PUBLIC_URL` is where users reach the app; it is required in production and
defaults to `http://localhost:$PORT` elsewhere.

## Library

A signed-in user's library holds their own playlists and other people's that
they saved from a share link (`src/library/`). Every route needs a signed-in
user (401 otherwise):

| Endpoint | Does |
| --- | --- |
| `GET /library` | Owned and saved playlists, newest first (by when created or saved). |
| `POST /library/saved` `{ token }` | Saves the playlist that share link token opens (201, the library entry). Saving again is fine. 404 for an unknown, revoked or replaced token; 409 for your own playlist. |
| `GET /library/saved/:id` | A saved playlist as it is now, read-only, in the same shape as `GET /shared/:token`. 404 if you didn't save it or its link is gone. |
| `DELETE /library/saved/:id` | Removes a saved playlist from your library (204), also when it isn't there. Never touches the original. |

```json
[
  { "id": "…", "name": "Mine", "description": null, "owned": true, "owner": { "displayName": "Bob" }, "addedAt": "…" },
  { "id": "…", "name": "Road trip", "description": "For the long drive", "owned": false, "owner": { "displayName": "Ann Lee" }, "addedAt": "…" }
]
```

A saved playlist (`owned: false`) follows the original: nothing is copied, so
the owner's changes show at once, and it gives no other rights (`/playlists/:id`
still answers 404). Holding the link is what grants access, so the
`saved_playlists` row keeps the hash of the token it was saved from and counts
only while that is still the playlist's link. Once the owner revokes or
replaces the link, the playlist leaves every library saved from it, and
`ShareLinksRepository` deletes those rows. Sharing again doesn't bring it back:
the new link has to be saved. Saved entries go with the playlist or the saver's
account. `GET /library` and `GET /library/saved/:id` are sent with
`Cache-Control: no-store`.

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
