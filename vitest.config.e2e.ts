import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    // A valid environment, so AppModule's config validation passes in tests.
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://test:test@localhost:5432/playlist_share_test',
      SESSION_SECRET: 'test-session-secret-at-least-32-chars',
    },
    root: './',
    include: ['**/*.e2e-spec.ts'],
  },
});
