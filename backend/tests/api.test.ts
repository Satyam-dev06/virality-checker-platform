/**
 * Backend API tests using Fastify's injection testing (app.inject).
 *
 * Covers:
 * - Health endpoint
 * - Valid analysis request
 * - Missing required fields
 * - Invalid platform
 * - Oversized input (both field limits and body-size limit)
 * - Invalid numeric fields
 * - Consistent response schema
 * - Prototype status and notice
 * - Internal error handling
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { MAX_HISTORICAL_ENGAGEMENT_METRIC } from '../src/schemas/analysis.schema';
import { PROTOTYPE_NOTICE, type AnalysisService } from '../src/services/analysis.service';

const VALID_BODY = {
  title: '5 AI Tools That Will Change Your Workflow',
  description:
    'A practical walkthrough of five AI tools that save hours every week, with real examples and honest trade-offs for each one.',
  platform: 'youtube-shorts',
  category: 'Tech & Innovation',
  targetAudience: 'Professionals',
  hashtags: '#AI, #productivity, #tech',
  creatorFollowerCount: 50000,
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp({
    logger: false,
    config: { rateLimitMax: 1000 },
    // Phase 3 suite: exercise the scoring API without any persistence.
    disablePersistence: true,
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

// ---------------------------------------------------------------------------
// Health endpoint
// ---------------------------------------------------------------------------

describe('GET /api/health', () => {
  it('returns status ok and the API version', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const payload = res.json();
    expect(payload.success).toBe(true);
    expect(payload.data.status).toBe('ok');
    expect(typeof payload.data.apiVersion).toBe('string');
    expect(payload.data.apiVersion.length).toBeGreaterThan(0);
    expect(typeof payload.data.uptimeSeconds).toBe('number');
    expect(typeof payload.data.timestamp).toBe('string');
  });
});

// ---------------------------------------------------------------------------
// Valid analysis request
// ---------------------------------------------------------------------------

describe('POST /api/analyze — valid request', () => {
  it('analyzes content and returns the full result envelope', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    expect(res.statusCode).toBe(200);
    const payload = res.json();
    expect(payload.success).toBe(true);

    const analysis = payload.data;
    expect(analysis.title).toBe(VALID_BODY.title);
    expect(analysis.platform).toBe('youtube-shorts');
    expect(analysis.category).toBe('Tech & Innovation');
    expect(analysis.hashtags).toEqual(['#AI', '#productivity', '#tech']);
    expect(analysis.creatorFollowerCount).toBe(50000);

    // Scores
    expect(typeof analysis.viralityScore).toBe('number');
    expect(analysis.viralityScore).toBeGreaterThanOrEqual(0);
    expect(analysis.viralityScore).toBeLessThanOrEqual(100);
    for (const factor of [
      'hookStrength',
      'audienceRelevance',
      'novelty',
      'shareability',
      'emotionalAppeal',
      'trendAlignment',
    ] as const) {
      expect(typeof analysis[factor]).toBe('number');
      expect(analysis[factor]).toBeGreaterThanOrEqual(0);
      expect(analysis[factor]).toBeLessThanOrEqual(100);
    }

    // Classification and qualitative output
    expect(['low', 'medium', 'high']).toContain(analysis.potentialLevel);
    expect(analysis.strengths.length).toBeGreaterThan(0);
    expect(Array.isArray(analysis.weaknesses)).toBe(true);
    expect(Array.isArray(analysis.improvements)).toBe(true);
    expect(analysis.alternativeHooks).toHaveLength(3);
    expect(analysis.contentVariations).toHaveLength(5);
    expect(Array.isArray(analysis.platformSuggestions)).toBe(true);
  });

  it('accepts hashtags as an array and historical engagement data', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        hashtags: ['#ai', '#tools'],
        historicalEngagement: { views: 10000, likes: 2000, comments: 300, shares: 500 },
      },
    });
    expect(res.statusCode).toBe(200);
    const payload = res.json();
    expect(payload.data.hashtags).toEqual(['#ai', '#tools']);
    expect(payload.data.historicalDataUsed).toBe(true);
    expect(payload.data.historicalEngagement).toEqual({
      views: 10000,
      likes: 2000,
      comments: 300,
      shares: 500,
    });
  });

  it('preserves zero values in historical engagement while reporting historicalDataUsed=false when views=0', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        historicalEngagement: { views: 0, likes: 0, comments: 0, shares: 0 },
      },
    });
    expect(res.statusCode).toBe(200);
    const payload = res.json();
    expect(payload.data.historicalDataUsed).toBe(false);
    expect(payload.data.historicalEngagement).toEqual({
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
    });
  });

  it('accepts historical engagement metrics at the chosen maximum (1_000_000_000_000)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        historicalEngagement: {
          views: MAX_HISTORICAL_ENGAGEMENT_METRIC,
          likes: MAX_HISTORICAL_ENGAGEMENT_METRIC,
          comments: 12_345,
          shares: 0,
        },
      },
    });
    expect(res.statusCode).toBe(200);
    const payload = res.json();
    expect(payload.data.historicalDataUsed).toBe(true);
    expect(payload.data.historicalEngagement).toEqual({
      views: MAX_HISTORICAL_ENGAGEMENT_METRIC,
      likes: MAX_HISTORICAL_ENGAGEMENT_METRIC,
      comments: 12_345,
      shares: 0,
    });
  });

  it('works with only the required fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        title: VALID_BODY.title,
        description: VALID_BODY.description,
        platform: 'linkedin',
        category: 'Educational',
        targetAudience: 'Students',
      },
    });
    expect(res.statusCode).toBe(200);
    const payload = res.json();
    expect(payload.data.historicalDataUsed).toBe(false);
    expect(payload.data.historicalEngagement).toBeUndefined();
    expect(payload.data.hashtags).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Prototype status and notice
// ---------------------------------------------------------------------------

describe('POST /api/analyze — prototype transparency', () => {
  it('marks results as prototype with a clear heuristic notice', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    const payload = res.json();
    expect(payload.data.isPrototype).toBe(true);
    expect(payload.meta.notice).toBe(PROTOTYPE_NOTICE);
    expect(payload.meta.notice).toMatch(/heuristic prototype estimate/i);
    expect(payload.meta.notice).toMatch(/not a prediction from a trained machine-learning model/i);
  });

  it('reports whether historical performance data was used', async () => {
    const withoutData = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    expect(withoutData.json().data.historicalDataUsed).toBe(false);

    const withData = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, historicalEngagement: { views: 5000, likes: 1000 } },
    });
    expect(withData.json().data.historicalDataUsed).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Consistent response schema
// ---------------------------------------------------------------------------

describe('POST /api/analyze — response schema consistency', () => {
  it('always returns the { success, data, meta } envelope', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    const payload = res.json();
    expect(Object.keys(payload).sort()).toEqual(['data', 'meta', 'success']);
    expect(payload.meta.apiVersion).toBe('1.0.0');

    const analysis = payload.data;
    const expectedKeys = [
      'alternativeHooks',
      'audienceRelevance',
      'category',
      'contentVariations',
      'createdAt',
      'description',
      'emotionalAppeal',
      'historicalDataUsed',
      'hookStrength',
      'id',
      'isPrototype',
      'novelty',
      'platform',
      'platformSuggestions',
      'potentialLevel',
      'shareability',
      'strengths',
      'targetAudience',
      'trendAlignment',
      'viralityScore',
      'weaknesses',
      'improvements',
    ];
    for (const key of expectedKeys) {
      expect(analysis).toHaveProperty(key);
    }
  });

  it('returns the same error envelope shape on every failure', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { title: 'x' },
    });
    expect(res.statusCode).toBe(400);
    const payload = res.json();
    expect(Object.keys(payload).sort()).toEqual(['error', 'meta', 'success']);
    expect(payload.success).toBe(false);
    expect(typeof payload.error.code).toBe('string');
    expect(typeof payload.error.message).toBe('string');
    expect(payload.meta.apiVersion).toBe('1.0.0');
  });

  it('returns a consistent envelope for unknown routes', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/does-not-exist' });
    expect(res.statusCode).toBe(404);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('NOT_FOUND');
  });
});

// ---------------------------------------------------------------------------
// Missing required fields
// ---------------------------------------------------------------------------

describe('POST /api/analyze — missing required fields', () => {
  it('rejects an empty body with field-level errors', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/analyze', payload: {} });
    expect(res.statusCode).toBe(400);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('VALIDATION_ERROR');

    const fields = (payload.error.details as { field: string }[]).map((d) => d.field);
    expect(fields).toContain('title');
    expect(fields).toContain('description');
    expect(fields).toContain('platform');
    expect(fields).toContain('category');
    expect(fields).toContain('targetAudience');
  });

  it('rejects a request missing only the description', async () => {
    const { description, ...withoutDescription } = VALID_BODY;
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: withoutDescription,
    });
    expect(res.statusCode).toBe(400);
    const payload = res.json();
    const details = payload.error.details as { field: string; message: string }[];
    expect(details.some((d) => d.field === 'description')).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Invalid platform
// ---------------------------------------------------------------------------

describe('POST /api/analyze — invalid platform', () => {
  it('rejects an unsupported platform', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, platform: 'tiktok' },
    });
    expect(res.statusCode).toBe(400);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a missing platform value', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, platform: undefined },
    });
    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// Oversized input
// ---------------------------------------------------------------------------

describe('POST /api/analyze — oversized input', () => {
  it('rejects a description over the 5000-character limit', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, description: 'x'.repeat(5001) },
    });
    expect(res.statusCode).toBe(400);
    const payload = res.json();
    const details = payload.error.details as { field: string }[];
    expect(details.some((d) => d.field === 'description')).toBe(true);
  });

  it('rejects a title over the 200-character limit', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, title: 'x'.repeat(201) },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects a body larger than the server body-size limit with 413', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      // Well beyond the 64 KB default limit
      payload: { ...VALID_BODY, description: 'y'.repeat(200_000) },
    });
    expect(res.statusCode).toBe(413);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('PAYLOAD_TOO_LARGE');
    // Safe message: no internals leaked
    expect(payload.error.message).not.toMatch(/stack|dist\/|node_modules/i);
  });
});

// ---------------------------------------------------------------------------
// Invalid numeric fields
// ---------------------------------------------------------------------------

describe('POST /api/analyze — invalid numeric fields', () => {
  it('rejects a negative follower count', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, creatorFollowerCount: -1 },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects a non-integer follower count', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, creatorFollowerCount: 12.5 },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects a string where a number is expected', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, creatorFollowerCount: 'many' },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects negative historical engagement values', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, historicalEngagement: { views: -100 } },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects decimal historical engagement values', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, historicalEngagement: { likes: 12.5 } },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects historical engagement values one above the maximum', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        historicalEngagement: { views: MAX_HISTORICAL_ENGAGEMENT_METRIC + 1 },
      },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects unsafe JavaScript integer values for historical engagement', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        historicalEngagement: { views: Number.MAX_SAFE_INTEGER + 1 },
      },
    });
    expect(res.statusCode).toBe(400);
  });

  it('rejects an oversized follower count', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, creatorFollowerCount: 10_000_000_000 },
    });
    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// Internal error handling
// ---------------------------------------------------------------------------

describe('POST /api/analyze — internal error handling', () => {
  it('returns a safe 500 envelope when the service throws, without leaking internals', async () => {
    const failingService: AnalysisService = {
      analyze() {
        throw new Error('SECRET_TOKEN=abc123 internal failure at /srv/app/dist/secret.js');
      },
    };
    const failingApp = await buildApp({
      logger: false,
      analysisService: failingService,
      config: { rateLimitMax: 1000 },
      disablePersistence: true,
    });
    await failingApp.ready();

    const res = await failingApp.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    expect(res.statusCode).toBe(500);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('INTERNAL_ERROR');
    expect(payload.error.message).toBe('An unexpected error occurred. Please try again later.');
    // No stack traces, secrets, or paths in the response body
    expect(res.body).not.toMatch(/SECRET_TOKEN/);
    expect(res.body).not.toMatch(/\/srv\/app/);
    expect(res.body).not.toMatch(/at\s+\w+\s+\(/); // stack-frame pattern

    await failingApp.close();
  });
});
