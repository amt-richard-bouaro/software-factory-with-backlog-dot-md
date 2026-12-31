import type { User } from '../users/user.js';
import { PlaylistPolicy } from './playlist.policy.js';

describe('PlaylistPolicy', () => {
  const policy = new PlaylistPolicy();
  const owner: User = {
    id: 'owner-id',
    email: 'ann@example.com',
    displayName: null,
    createdAt: new Date(),
  };
  const other: User = {
    id: 'other-id',
    email: 'bob@example.com',
    displayName: null,
    createdAt: new Date(),
  };
  const playlist = { ownerId: owner.id };

  it.each(['view', 'update', 'delete', 'share'] as const)(
    'lets the owner %s the playlist',
    (ability) => {
      expect(policy[ability](owner, playlist)).toBe(true);
    },
  );

  it.each(['view', 'update', 'delete', 'share'] as const)(
    'does not let another user %s the playlist',
    (ability) => {
      expect(policy[ability](other, playlist)).toBe(false);
    },
  );
});
