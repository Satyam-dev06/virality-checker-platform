import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../src/app';
import { loadConfig } from '../src/config';

const VALID_BODY = {
  title: 'A practical productivity tip',
  description:
    'A concise example that explains a useful productivity workflow.',
  platform: 'youtube-shorts',
  category: 'Tech & Innovation',
  targetAudience: 'Professionals',
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('TC-UNIT-06 — loadConfig validation', () => {
  it('requires a PostgreSQL DATABASE_URL', () => {
    vi.stubEnv('DATABASE_URL', '');
    expect(() => loadConfig()).toThrow(/Missing required environment variable DATABASE_URL/);

    vi.stubEnv('DATABASE_URL', 'https://example.test/db');
    expect(() => loadConfig()).toThrow(/expected a postgres:\/\//);
  });

  it('validates BODY_LIMIT_BYTES and parses CORS origins', () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://test:test@localhost:5432/test');
    vi.stubEnv('BODY_LIMIT_BYTES', '12.5');
    expect(() => loadConfig()).toThrow(/Invalid environment variable BODY_LIMIT_BYTES/);

    vi.stubEnv('BODY_LIMIT_BYTES', '65536');
    vi.stubEnv('CORS_ORIGINS', 'https://one.example, https://two.example');
    expect(loadConfig().corsOrigins).toEqual([
      'https://one.example',
      'https://two.example',
    ]);

    vi.stubEnv('CORS_ORIGINS', '*');
    expect(loadConfig().corsOrigins).toBe(true);
  });
});

describe('TC-API-03 — malformed JSON defect characterization', () => {
  it('records the actual Fastify parser error code instead of documented INVALID_JSON', async () => {
    const app = await buildApp({
      logger: false,
      config: { rateLimitMax: 1000 },
      disablePersistence: true,
    });

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/analyze',
        headers: { 'content-type': 'application/json' },
        payload: '{"title":',
      });

      expect(response.statusCode).toBe(400);
      expect(response.json().error.code).toBe('FST_ERR_CTP_INVALID_JSON_BODY');
      expect(response.json().error.code).not.toBe('INVALID_JSON');
    } finally {
      await app.close();
    }
  });
});

describe('TC-SEC-01 — rate-limit defect characterization', () => {
  it('records HTTP 500 for an exceeded request while health remains exempt', async () => {
    const app = await buildApp({
      logger: false,
      config: { rateLimitMax: 1, rateLimitWindowMs: 60_000 },
      disablePersistence: true,
    });

    try {
      const healthResponses = await Promise.all([
        app.inject({ method: 'GET', url: '/api/health' }),
        app.inject({ method: 'GET', url: '/api/health' }),
      ]);
      expect(healthResponses.map(({ statusCode }) => statusCode)).toEqual([200, 200]);

      const first = await app.inject({
        method: 'POST',
        url: '/api/analyze',
        payload: VALID_BODY,
      });
      const limited = await app.inject({
        method: 'POST',
        url: '/api/analyze',
        payload: VALID_BODY,
      });

      expect(first.statusCode).toBe(200);
      expect(limited.statusCode).toBe(500);
      expect(limited.json().error.code).not.toBe('RATE_LIMIT_EXCEEDED');
    } finally {
      await app.close();
    }
  });
});

describe('TC-SEC-02 — CORS origin policy', () => {
  it('reflects an allowed origin and omits the allow-origin header for an untrusted origin', async () => {
    const app = await buildApp({
      logger: false,
      config: {
        corsOrigins: ['https://trusted.example'],
        rateLimitMax: 1000,
      },
      disablePersistence: true,
    });

    try {
      const allowed = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: { origin: 'https://trusted.example' },
      });
      const untrusted = await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: { origin: 'https://untrusted.example' },
      });

      expect(allowed.headers['access-control-allow-origin']).toBe(
        'https://trusted.example'
      );
      expect(untrusted.headers['access-control-allow-origin']).toBeUndefined();
    } finally {
      await app.close();
    }
  });
});

describe('TC-SEC-03 — request log secret characterization', () => {
  it('does not log plaintext secrets and confirms the serialized request omits headers', async () => {
    const authorization = 'Bearer test-authorization-secret';
    const cookie = 'session=test-cookie-secret';
    const apiKey = 'test-api-key-secret';
    const originalWrite = process.stdout.write;
    let captured = '';

    process.stdout.write = ((chunk: string | Uint8Array) => {
      captured += chunk.toString();
      return true;
    }) as typeof process.stdout.write;

    const app = await buildApp({
      config: { logLevel: 'info', rateLimitMax: 1000 },
      disablePersistence: true,
    });

    try {
      await app.inject({
        method: 'GET',
        url: '/api/health',
        headers: {
          authorization,
          cookie,
          'x-api-key': apiKey,
        },
      });
      await app.close();
    } finally {
      process.stdout.write = originalWrite;
    }

    expect(captured).toContain('incoming request');
    expect(captured).not.toContain(authorization);
    expect(captured).not.toContain(cookie);
    expect(captured).not.toContain(apiKey);

    const requestRecords = captured
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { req?: Record<string, unknown> })
      .filter((record) => record.req !== undefined);
    expect(requestRecords.length).toBeGreaterThan(0);
    for (const { req } of requestRecords) {
      expect(req).not.toHaveProperty('headers');
    }
  });
});
