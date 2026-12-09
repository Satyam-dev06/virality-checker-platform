/**
 * Vitest global setup.
 *
 * `loadConfig()` requires a syntactically valid DATABASE_URL (fail-fast for
 * production). Tests use an in-memory fake persistence layer and never connect
 * to a database, but the env var must still be present for config parsing.
 * A placeholder URL satisfies validation without pointing at anything real.
 */

process.env.DATABASE_URL ??=
  'postgresql://placeholder:placeholder@localhost:5432/virality_checker_test';
process.env.LOG_LEVEL = 'silent';
