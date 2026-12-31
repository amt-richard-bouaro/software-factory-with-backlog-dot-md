import { envSchema } from './env.schema.js';

const valid = {
  DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
  SESSION_SECRET: 'x'.repeat(32),
};

function issuePaths(input: Record<string, unknown>): string[] {
  const result = envSchema.safeParse(input);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.'));
}

describe('envSchema', () => {
  it('applies defaults for optional variables', () => {
    expect(envSchema.parse(valid)).toEqual({
      ...valid,
      NODE_ENV: 'development',
      PORT: 3000,
      PUBLIC_URL: 'http://localhost:3000',
      MAIL_FROM: 'Playlist Share <no-reply@localhost>',
    });
  });

  it('defaults PUBLIC_URL to localhost on PORT', () => {
    expect(envSchema.parse({ ...valid, PORT: '8080' }).PUBLIC_URL).toBe(
      'http://localhost:8080',
    );
  });

  it('drops a trailing slash from PUBLIC_URL', () => {
    expect(
      envSchema.parse({ ...valid, PUBLIC_URL: 'https://example.com/app/' })
        .PUBLIC_URL,
    ).toBe('https://example.com/app');
  });

  it('requires PUBLIC_URL, MAIL_URL and MAIL_FROM in production', () => {
    expect(issuePaths({ ...valid, NODE_ENV: 'production' })).toEqual([
      'PUBLIC_URL',
      'MAIL_URL',
      'MAIL_FROM',
    ]);
    expect(
      issuePaths({
        ...valid,
        NODE_ENV: 'production',
        PUBLIC_URL: 'https://example.com',
        MAIL_URL: 'smtps://user:pass@smtp.example.com:465',
        MAIL_FROM: 'Playlist Share <no-reply@example.com>',
      }),
    ).toEqual([]);
  });

  it.each(['smtp://localhost:1025', 'smtps://user:pass@smtp.example.com'])(
    'accepts MAIL_URL=%s',
    (url) => {
      expect(issuePaths({ ...valid, MAIL_URL: url })).toEqual([]);
    },
  );

  it.each(['not a url', 'https://smtp.example.com'])(
    'rejects MAIL_URL=%s',
    (url) => {
      expect(issuePaths({ ...valid, MAIL_URL: url })).toEqual(['MAIL_URL']);
    },
  );

  it('keeps MAIL_FROM as given, trimmed', () => {
    expect(
      envSchema.parse({ ...valid, MAIL_FROM: ' Me <me@example.com> ' })
        .MAIL_FROM,
    ).toBe('Me <me@example.com>');
  });

  it.each(['not a url', 'ftp://example.com'])(
    'rejects PUBLIC_URL=%s',
    (url) => {
      expect(issuePaths({ ...valid, PUBLIC_URL: url })).toEqual(['PUBLIC_URL']);
    },
  );

  it('coerces PORT to a number', () => {
    expect(envSchema.parse({ ...valid, PORT: '8080' }).PORT).toBe(8080);
  });

  it.each(['abc', '0', '70000', '3.5'])('rejects PORT=%s', (port) => {
    expect(issuePaths({ ...valid, PORT: port })).toEqual(['PORT']);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(issuePaths({ ...valid, NODE_ENV: 'staging' })).toEqual(['NODE_ENV']);
  });

  it('requires DATABASE_URL and SESSION_SECRET', () => {
    expect(issuePaths({})).toEqual(['DATABASE_URL', 'SESSION_SECRET']);
  });

  it.each(['not a url', 'mysql://user@localhost/db'])(
    'rejects DATABASE_URL=%s',
    (url) => {
      expect(issuePaths({ ...valid, DATABASE_URL: url })).toEqual([
        'DATABASE_URL',
      ]);
    },
  );

  it('accepts a postgresql:// DATABASE_URL', () => {
    expect(
      issuePaths({ ...valid, DATABASE_URL: 'postgresql://localhost/db' }),
    ).toEqual([]);
  });

  it('rejects a SESSION_SECRET shorter than 32 characters', () => {
    expect(issuePaths({ ...valid, SESSION_SECRET: 'x'.repeat(31) })).toEqual([
      'SESSION_SECRET',
    ]);
  });
});
