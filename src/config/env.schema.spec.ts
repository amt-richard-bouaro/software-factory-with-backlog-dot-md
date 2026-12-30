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
    });
  });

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
