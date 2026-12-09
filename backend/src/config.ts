/**
 * Application configuration.
 *
 * All values come from environment variables with safe defaults for local
 * development. Validation fails fast at startup with a clear message so that
 * misconfiguration never surfaces as a 500 at request time.
 */

export interface AppConfig {
  host: string;
  port: number;
  /** 'development' | 'production' | 'test' */
  environment: string;
  /** API version reported by GET /api/health and response metadata. */
  apiVersion: string;
  /** Allowed CORS origins. `true` means reflect any origin (dev convenience). */
  corsOrigins: string[] | true;
  /** Max requests per window per IP. */
  rateLimitMax: number;
  rateLimitWindowMs: number;
  /** Max JSON body size in bytes. */
  bodyLimitBytes: number;
  /** Pino log level. */
  logLevel: string;
  /** Postgres connection string (Prisma reads this directly too). */
  databaseUrl: string;
}

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'];

function readInt(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(
      `Invalid environment variable ${name}: expected an integer between ${min} and ${max}, got "${raw}".`
    );
  }
  return value;
}

function readCorsOrigins(): string[] | true {
  const raw = process.env.CORS_ORIGINS;
  if (!raw || raw.trim() === '') {
    // Sensible default: the Next.js dev server.
    return ['http://localhost:3000', 'http://127.0.0.1:3000'];
  }
  if (raw.trim() === '*') return true;
  const origins = raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  for (const origin of origins) {
    try {
      // Validate it is a well-formed absolute URL.
      const url = new URL(origin);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new Error('unsupported protocol');
      }
    } catch {
      throw new Error(
        `Invalid environment variable CORS_ORIGINS: "${origin}" is not a valid http(s) origin.`
      );
    }
  }
  return origins;
}

function readLogLevel(): string {
  const raw = process.env.LOG_LEVEL;
  if (!raw) return 'info';
  if (!LOG_LEVELS.includes(raw)) {
    throw new Error(
      `Invalid environment variable LOG_LEVEL: expected one of ${LOG_LEVELS.join(', ')}, got "${raw}".`
    );
  }
  return raw;
}

function readDatabaseUrl(): string {
  const raw = process.env.DATABASE_URL;
  if (!raw || raw.trim() === '') {
    throw new Error(
      'Missing required environment variable DATABASE_URL. ' +
        'Set it to a PostgreSQL connection string (see backend/.env.example).'
    );
  }
  try {
    const url = new URL(raw);
    if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
      throw new Error('unsupported protocol');
    }
  } catch {
    throw new Error(
      'Invalid environment variable DATABASE_URL: expected a postgres:// or postgresql:// URL.'
    );
  }
  return raw;
}

export function loadConfig(): AppConfig {
  return {
    host: process.env.HOST || '0.0.0.0',
    port: readInt('PORT', 4000, 1, 65535),
    environment: process.env.NODE_ENV || 'development',
    apiVersion: process.env.API_VERSION || '1.0.0',
    corsOrigins: readCorsOrigins(),
    rateLimitMax: readInt('RATE_LIMIT_MAX', 100, 1, 1_000_000),
    rateLimitWindowMs: readInt('RATE_LIMIT_WINDOW_MS', 60_000, 1000, 3_600_000),
    bodyLimitBytes: readInt('BODY_LIMIT_BYTES', 64 * 1024, 1024, 10 * 1024 * 1024),
    logLevel: readLogLevel(),
    databaseUrl: readDatabaseUrl(),
  };
}
