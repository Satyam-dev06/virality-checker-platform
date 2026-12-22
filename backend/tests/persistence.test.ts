/**
 * Phase 4 tests: persistence service + history API.
 *
 * Runs the REAL persistence logic and routes against an in-memory fake
 * `DbClient` (tests/helpers/fake-db.ts) — no live database required and no
 * destructive operations against real data. Covers:
 *  - create/getById/list/delete round-trips
 *  - pagination, search, filter, and sort behavior
 *  - input validation with consistent, typed errors
 *  - database failures mapped to safe 503 envelopes (no leaked internals)
 *  - POST /api/analyze persisting its result
 *  - health database readiness probe
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app';
import { createFakeDb, type FakeDb } from './helpers/fake-db';
import {
  createAnalysisPersistence,
  PersistenceError,
  MAX_PAGE_SIZE,
  DEFAULT_PAGE_SIZE,
  type AnalysisPersistence,
} from '../src/services/analysis-persistence.service';
import { MAX_HISTORICAL_ENGAGEMENT_METRIC } from '../src/schemas/analysis.schema';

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

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

let fake: FakeDb;
let app: FastifyInstance;
let persistence: AnalysisPersistence;

beforeAll(async () => {
  fake = createFakeDb();
  persistence = createAnalysisPersistence(fake.client);
  app = await buildApp({
    logger: false,
    config: { rateLimitMax: 1000 },
    db: fake.client,
  });
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  // Each test starts from an empty store (and no pending injected failure).
  fake.controls.clear();
});

// ---------------------------------------------------------------------------
// Persistence service
// ---------------------------------------------------------------------------

describe('persistence service — create/getById', () => {
  it('round-trips a created analysis', async () => {
    const saved = await persistence.create({
      title: 'Round trip',
      description: 'A description long enough to be realistic for this test.',
      platform: 'x',
      category: 'Other',
      targetAudience: 'General Audience',
      hashtags: ['#a', '#b'],
      overallScore: 71,
      potentialLevel: 'high',
      factorScores: {
        hookStrength: 70,
        audienceRelevance: 72,
        novelty: 65,
        shareability: 74,
        emotionalAppeal: 69,
        trendAlignment: 76,
      },
      strengths: ['Clear hook'],
      weaknesses: ['Thin conclusion'],
      improvements: ['Add a payoff'],
      alternativeHooks: ['Hook 1'],
      contentVariations: ['Variation A'],
      platformSuggestions: ['Post at 6pm'],
      isPrototype: true,
      historicalDataUsed: false,
    });

    expect(saved.id).toMatch(UUID_RE);
    expect(typeof saved.createdAt).toBe('string');
    expect(saved.updatedAt).toBeDefined();

    const fetched = await persistence.getById(saved.id);
    expect(fetched).not.toBeNull();
    expect(fetched!.title).toBe('Round trip');
    expect(fetched!.overallScore).toBe(71);
    expect(fetched!.factorScores.hookStrength).toBe(70);
    expect(fetched!.hashtags).toEqual(['#a', '#b']);
    expect(fetched!.strengths).toEqual(['Clear hook']);
    expect(fetched!.isPrototype).toBe(true);
  });

  it('returns null for a well-formed but missing id', async () => {
    expect(await persistence.getById(crypto.randomUUID())).toBeNull();
  });

  it('rejects a malformed id with INVALID_ARGUMENT', async () => {
    await expect(persistence.getById('not-a-uuid')).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
  });

  it('preserves historical engagement fields when provided', async () => {
    const saved = await persistence.create({
      title: 'With history',
      description: 'A description long enough to be realistic for this test.',
      platform: 'linkedin',
      category: 'Educational',
      targetAudience: 'Engineers',
      hashtags: [],
      historicalEngagement: { views: 1000, likes: 200 },
      overallScore: 50,
      potentialLevel: 'medium',
      factorScores: {
        hookStrength: 50,
        audienceRelevance: 50,
        novelty: 50,
        shareability: 50,
        emotionalAppeal: 50,
        trendAlignment: 50,
      },
      strengths: [],
      weaknesses: [],
      improvements: [],
      alternativeHooks: [],
      contentVariations: [],
      platformSuggestions: [],
      isPrototype: true,
      historicalDataUsed: true,
    });
    const fetched = await persistence.getById(saved.id);
    expect(fetched!.historicalEngagement).toEqual({ views: 1000, likes: 200 });
  });

  it('round-trips zero and multi-billion BigInt historical engagement values cleanly as safe JS numbers', async () => {
    const saved = await persistence.create({
      title: 'BigInt engagement bounds',
      description: 'Verifies 0, values above INT4 max, and the 1e12 upper bound.',
      platform: 'youtube-shorts',
      category: 'Tech & Innovation',
      targetAudience: 'Tech Enthusiasts',
      hashtags: [],
      historicalEngagement: {
        views: MAX_HISTORICAL_ENGAGEMENT_METRIC,
        likes: 5_000_000_000, // exceeds 32-bit PostgreSQL INT4 max (2,147,483,647)
        comments: 0,
        shares: 250_000,
      },
      overallScore: 75,
      potentialLevel: 'high',
      factorScores: {
        hookStrength: 75,
        audienceRelevance: 75,
        novelty: 75,
        shareability: 75,
        emotionalAppeal: 75,
        trendAlignment: 75,
      },
      strengths: [],
      weaknesses: [],
      improvements: [],
      alternativeHooks: [],
      contentVariations: [],
      platformSuggestions: [],
      isPrototype: true,
      historicalDataUsed: true,
    });

    // Underlying store holds native bigint values mirroring Prisma BigInt? columns.
    const rawRow = fake.controls.rows().find((r) => r.id === saved.id)!;
    expect(typeof rawRow.historicalViews).toBe('bigint');
    expect(rawRow.historicalViews).toBe(1_000_000_000_000n);
    expect(rawRow.historicalLikes).toBe(5_000_000_000n);
    expect(rawRow.historicalComments).toBe(0n);

    const fetched = await persistence.getById(saved.id);
    expect(fetched!.historicalEngagement).toEqual({
      views: MAX_HISTORICAL_ENGAGEMENT_METRIC,
      likes: 5_000_000_000,
      comments: 0,
      shares: 250_000,
    });
    expect(() => JSON.stringify(fetched)).not.toThrow();
  });

  it('rejects out-of-range, negative, decimal, and unsafe historical engagement inputs on create', async () => {
    const baseCreate = {
      title: 'Invalid bounds',
      description: 'A description long enough to satisfy length requirements.',
      platform: 'x',
      category: 'Other',
      targetAudience: 'General Audience',
      hashtags: [],
      overallScore: 50,
      potentialLevel: 'medium' as const,
      factorScores: {
        hookStrength: 50,
        audienceRelevance: 50,
        novelty: 50,
        shareability: 50,
        emotionalAppeal: 50,
        trendAlignment: 50,
      },
      strengths: [],
      weaknesses: [],
      improvements: [],
      alternativeHooks: [],
      contentVariations: [],
      platformSuggestions: [],
      isPrototype: true,
      historicalDataUsed: false,
    };

    for (const invalidViews of [
      MAX_HISTORICAL_ENGAGEMENT_METRIC + 1,
      -1,
      12.5,
      Number.MAX_SAFE_INTEGER + 1,
    ]) {
      await expect(
        persistence.create({
          ...baseCreate,
          historicalEngagement: { views: invalidViews },
        })
      ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
    }
  });

  it('rejects stored BigInt rows exceeding MAX_SAFE_INTEGER with DATABASE_ERROR', async () => {
    const row = fake.controls.insert({
      title: 'Unsafe stored bigint',
      historicalViews: BigInt(Number.MAX_SAFE_INTEGER) + 1n,
    });
    await expect(persistence.getById(row.id)).rejects.toMatchObject({
      code: 'DATABASE_ERROR',
    });

    const res = await app.inject({ method: 'GET', url: `/api/analyses/${row.id}` });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe('SERVICE_UNAVAILABLE');
  });
});

describe('persistence service — list', () => {
  it('returns empty results with correct pagination metadata', async () => {
    const res = await persistence.list({});
    expect(res.items).toEqual([]);
    expect(res.total).toBe(0);
    expect(res.page).toBe(1);
    expect(res.pageSize).toBe(DEFAULT_PAGE_SIZE);
    expect(res.totalPages).toBe(0);
  });

  it('paginates deterministically (newest first by default)', async () => {
    const base = Date.parse('2026-01-01T00:00:00Z');
    for (let i = 0; i < 5; i++) {
      fake.controls.insert({
        title: `Item ${i}`,
        createdAt: new Date(base + i * 1000),
        updatedAt: new Date(base + i * 1000),
        overallScore: 50 + i,
      });
    }

    const page1 = await persistence.list({ page: 1, pageSize: 2 });
    expect(page1.items.map((i) => i.title)).toEqual(['Item 4', 'Item 3']);
    expect(page1.total).toBe(5);
    expect(page1.totalPages).toBe(3);

    const page3 = await persistence.list({ page: 3, pageSize: 2 });
    expect(page3.items.map((i) => i.title)).toEqual(['Item 0']);

    // Page beyond the end: empty items, metadata unchanged.
    const page9 = await persistence.list({ page: 9, pageSize: 2 });
    expect(page9.items).toEqual([]);
    expect(page9.total).toBe(5);
  });

  it('sorts by overallScore in both directions', async () => {
    fake.controls.insert({ title: 'low', overallScore: 10, createdAt: new Date(1), updatedAt: new Date(1) });
    fake.controls.insert({ title: 'high', overallScore: 90, createdAt: new Date(2), updatedAt: new Date(2) });
    fake.controls.insert({ title: 'mid', overallScore: 50, createdAt: new Date(3), updatedAt: new Date(3) });

    const desc = await persistence.list({ sortBy: 'overallScore', sortOrder: 'desc' });
    expect(desc.items.map((i) => i.title)).toEqual(['high', 'mid', 'low']);

    const asc = await persistence.list({ sortBy: 'overallScore', sortOrder: 'asc' });
    expect(asc.items.map((i) => i.title)).toEqual(['low', 'mid', 'high']);
  });

  it('filters by platform and category', async () => {
    fake.controls.insert({ title: 'reel', platform: 'instagram-reels', category: 'Lifestyle' });
    fake.controls.insert({ title: 'short', platform: 'youtube-shorts', category: 'Tech & Innovation' });
    fake.controls.insert({ title: 'post', platform: 'x', category: 'Lifestyle' });

    const byPlatform = await persistence.list({ platform: 'x' });
    expect(byPlatform.items.map((i) => i.title)).toEqual(['post']);
    expect(byPlatform.total).toBe(1);

    const byCategory = await persistence.list({ category: 'Lifestyle' });
    expect(byCategory.items.map((i) => i.title).sort()).toEqual(['post', 'reel']);

    const both = await persistence.list({ platform: 'x', category: 'Lifestyle' });
    expect(both.items.map((i) => i.title)).toEqual(['post']);
  });

  it('searches title and description case-insensitively', async () => {
    fake.controls.insert({ title: 'Cooking Pasta 101', description: 'Boil water.' });
    fake.controls.insert({ title: 'Travel Vlog', description: 'A guide to PARIS landmarks.' });
    fake.controls.insert({ title: 'Untouched', description: 'Nothing relevant here.' });

    const byTitle = await persistence.list({ search: 'pasta' });
    expect(byTitle.items.map((i) => i.title)).toEqual(['Cooking Pasta 101']);

    const byDescription = await persistence.list({ search: 'paris' });
    expect(byDescription.items.map((i) => i.title)).toEqual(['Travel Vlog']);

    const noMatch = await persistence.list({ search: 'zzz-no-match' });
    expect(noMatch.items).toEqual([]);
    expect(noMatch.total).toBe(0);
  });

  it('rejects invalid parameters with INVALID_ARGUMENT', async () => {
    await expect(persistence.list({ page: 0 })).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
    await expect(persistence.list({ pageSize: MAX_PAGE_SIZE + 1 })).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
    await expect(
      persistence.list({ sortBy: 'viralityScore' as never })
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
    await expect(
      persistence.list({ sortOrder: 'sideways' as never })
    ).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
    await expect(persistence.list({ search: 'x'.repeat(201) })).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
  });
});

describe('persistence service — delete', () => {
  it('deletes an existing record and returns true', async () => {
    const row = fake.controls.insert({ title: 'to delete' });
    expect(await persistence.delete(row.id)).toBe(true);
    expect(await persistence.getById(row.id)).toBeNull();
  });

  it('returns false when the record does not exist (Prisma P2025)', async () => {
    expect(await persistence.delete(crypto.randomUUID())).toBe(false);
  });

  it('rejects a malformed id', async () => {
    await expect(persistence.delete('nope')).rejects.toMatchObject({
      code: 'INVALID_ARGUMENT',
    });
  });
});

describe('persistence service — database errors', () => {
  it('wraps database failures in a generic DATABASE_ERROR (no internals)', async () => {
    const row = fake.controls.insert({ title: 'existing' });
    fake.controls.failNext(new Error('connection refused at db.internal:5432'));

    try {
      await persistence.getById(row.id);
      expect.unreachable('expected a PersistenceError');
    } catch (err) {
      expect(err).toBeInstanceOf(PersistenceError);
      expect((err as PersistenceError).code).toBe('DATABASE_ERROR');
      // The message must never leak driver/infra details.
      expect((err as PersistenceError).message).not.toMatch(/connection refused|db\.internal/i);
    }
  });

  it('wraps list failures the same way', async () => {
    fake.controls.failNext(new Error('SELECT * FROM secret_table failed'));
    await expect(persistence.list({})).rejects.toMatchObject({
      code: 'DATABASE_ERROR',
    });
  });
});

// ---------------------------------------------------------------------------
// History API (HTTP layer)
// ---------------------------------------------------------------------------

describe('POST /api/analyze — persists its result', () => {
  it('stores the analysis so it appears in history', async () => {
    const before = (await persistence.list({})).total;

    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    expect(res.statusCode).toBe(200);
    const { data: analysis } = res.json();

    expect(analysis.id).toMatch(UUID_RE);

    const after = await persistence.list({});
    expect(after.total).toBe(before + 1);

    const saved = await persistence.getById(analysis.id);
    expect(saved).not.toBeNull();
    expect(saved!.title).toBe(VALID_BODY.title);
    expect(saved!.overallScore).toBe(analysis.viralityScore);
    expect(saved!.potentialLevel).toBe(analysis.potentialLevel);
    expect(saved!.factorScores).toEqual({
      hookStrength: analysis.hookStrength,
      audienceRelevance: analysis.audienceRelevance,
      novelty: analysis.novelty,
      shareability: analysis.shareability,
      emotionalAppeal: analysis.emotionalAppeal,
      trendAlignment: analysis.trendAlignment,
    });
    expect(saved!.isPrototype).toBe(true);
  });

  it('persists and serializes BigInt historical engagement values (> INT4 max and 0) over HTTP', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        title: 'Multi-billion BigInt round-trip',
        historicalEngagement: {
          views: MAX_HISTORICAL_ENGAGEMENT_METRIC,
          likes: 5_000_000_000,
          comments: 0,
          shares: 42,
        },
      },
    });
    expect(res.statusCode).toBe(200);
    const created = res.json().data;
    expect(created.historicalEngagement).toEqual({
      views: MAX_HISTORICAL_ENGAGEMENT_METRIC,
      likes: 5_000_000_000,
      comments: 0,
      shares: 42,
    });

    const detail = await app.inject({
      method: 'GET',
      url: `/api/analyses/${created.id}`,
    });
    expect(detail.statusCode).toBe(200);
    expect(detail.json().data.historicalEngagement).toEqual({
      views: MAX_HISTORICAL_ENGAGEMENT_METRIC,
      likes: 5_000_000_000,
      comments: 0,
      shares: 42,
    });
  });

  it('returns 503 with a safe envelope when persistence fails', async () => {
    fake.controls.failNext(new Error('ECONNREFUSED 10.0.0.5:5432'));

    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    expect(res.statusCode).toBe(503);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(res.body).not.toMatch(/ECONNREFUSED|10\.0\.0\.5/);
  });
});

describe('GET /api/analyses — list', () => {
  it('returns the paginated envelope with API-shaped items', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/analyses' });
    expect(res.statusCode).toBe(200);
    const payload = res.json();

    expect(payload.success).toBe(true);
    expect(Object.keys(payload).sort()).toEqual(['data', 'meta', 'success']);
    expect(payload.meta.apiVersion).toBe('1.0.0');

    const { items, total, page, pageSize, totalPages } = payload.data;
    expect(Array.isArray(items)).toBe(true);
    expect(typeof total).toBe('number');
    expect(page).toBe(1);
    expect(pageSize).toBe(DEFAULT_PAGE_SIZE);
    expect(typeof totalPages).toBe('number');

    if (items.length > 0) {
      const item = items[0];
      // Same analysis shape as POST /api/analyze's data.
      for (const key of [
        'id', 'title', 'description', 'platform', 'category', 'targetAudience',
        'hashtags', 'createdAt', 'viralityScore', 'potentialLevel',
        'hookStrength', 'audienceRelevance', 'novelty', 'shareability',
        'emotionalAppeal', 'trendAlignment', 'strengths', 'weaknesses',
        'improvements', 'alternativeHooks', 'contentVariations',
        'platformSuggestions', 'historicalDataUsed', 'isPrototype',
      ]) {
        expect(item).toHaveProperty(key);
      }
      expect(item.isPrototype).toBe(true);
    }
  });

  it('honors page, pageSize, search, filters, and sort query params', async () => {
    // Seed controlled data through the same client the app uses.
    const seed = await persistence.create({
      title: 'Zebra farming basics',
      description: 'Everything about zebras.',
      platform: 'x',
      category: 'Other',
      targetAudience: 'Farmers',
      hashtags: [],
      overallScore: 20,
      potentialLevel: 'low',
      factorScores: {
        hookStrength: 20, audienceRelevance: 20, novelty: 20,
        shareability: 20, emotionalAppeal: 20, trendAlignment: 20,
      },
      strengths: [], weaknesses: [], improvements: [],
      alternativeHooks: [], contentVariations: [], platformSuggestions: [],
      isPrototype: true,
      historicalDataUsed: false,
    });
    const seed2 = await persistence.create({
      title: 'Alpha cooking show',
      description: 'Cooking with confidence.',
      platform: 'youtube-shorts',
      category: 'How-to & Tutorials',
      targetAudience: 'Home cooks',
      hashtags: [],
      overallScore: 88,
      potentialLevel: 'high',
      factorScores: {
        hookStrength: 88, audienceRelevance: 88, novelty: 88,
        shareability: 88, emotionalAppeal: 88, trendAlignment: 88,
      },
      strengths: [], weaknesses: [], improvements: [],
      alternativeHooks: [], contentVariations: [], platformSuggestions: [],
      isPrototype: true,
      historicalDataUsed: false,
    });

    const search = await app.inject({
      method: 'GET',
      url: '/api/analyses?search=zebra',
    });
    expect(search.statusCode).toBe(200);
    expect(search.json().data.items.map((i: { id: string }) => i.id)).toContain(seed.id);

    const filtered = await app.inject({
      method: 'GET',
      url: '/api/analyses?platform=youtube-shorts&category=How-to%20%26%20Tutorials',
    });
    expect(filtered.statusCode).toBe(200);
    expect(filtered.json().data.items.map((i: { id: string }) => i.id)).toContain(seed2.id);
    expect(filtered.json().data.items.map((i: { id: string }) => i.id)).not.toContain(seed.id);

    const sorted = await app.inject({
      method: 'GET',
      url: '/api/analyses?sortBy=overallScore&sortOrder=asc&pageSize=100',
    });
    expect(sorted.statusCode).toBe(200);
    const scores = sorted.json().data.items.map(
      (i: { viralityScore: number }) => i.viralityScore
    );
    const sortedCopy = [...scores].sort((a, b) => a - b);
    expect(scores).toEqual(sortedCopy);

    const paged = await app.inject({
      method: 'GET',
      url: '/api/analyses?page=1&pageSize=1',
    });
    expect(paged.statusCode).toBe(200);
    expect(paged.json().data.items).toHaveLength(1);
    expect(paged.json().data.pageSize).toBe(1);
  });

  it('rejects invalid query parameters with a 400 validation envelope', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/analyses?pageSize=9999',
    });
    expect(res.statusCode).toBe(400);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns a safe 503 envelope when the database is down', async () => {
    fake.controls.failNext(new Error('pg driver exploded: creds=supersecret'));
    const res = await app.inject({ method: 'GET', url: '/api/analyses' });
    expect(res.statusCode).toBe(503);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('SERVICE_UNAVAILABLE');
    expect(res.body).not.toMatch(/pg driver|supersecret/);
  });
});

describe('GET /api/analyses/:id — detail', () => {
  it('returns a single record with the standard envelope', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        title: 'A detailable analysis result',
        historicalEngagement: { views: 12000, likes: 900, comments: 45, shares: 80 },
      },
    });
    const id = created.json().data.id as string;
    expect(created.json().data.historicalEngagement).toEqual({
      views: 12000,
      likes: 900,
      comments: 45,
      shares: 80,
    });

    const res = await app.inject({ method: 'GET', url: `/api/analyses/${id}` });
    expect(res.statusCode).toBe(200);
    const payload = res.json();
    expect(payload.success).toBe(true);
    expect(payload.data.id).toBe(id);
    expect(payload.data.title).toBe('A detailable analysis result');
    expect(payload.data.historicalDataUsed).toBe(true);
    expect(payload.data.historicalEngagement).toEqual({
      views: 12000,
      likes: 900,
      comments: 45,
      shares: 80,
    });
    expect(payload.meta.apiVersion).toBe('1.0.0');

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/analyses?search=detailable',
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data.items[0].historicalEngagement).toEqual({
      views: 12000,
      likes: 900,
      comments: 45,
      shares: 80,
    });
  });

  it('returns 404 with the consistent envelope for a missing record', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/analyses/${crypto.randomUUID()}`,
    });
    expect(res.statusCode).toBe(404);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('NOT_FOUND');
    expect(payload.meta.apiVersion).toBe('1.0.0');
  });

  it('returns 400 for a malformed id', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/analyses/definitely-not-a-uuid' });
    expect(res.statusCode).toBe(400);
    const payload = res.json();
    expect(payload.success).toBe(false);
    expect(payload.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 503 without leaking internals when the database is down', async () => {
    const row = fake.controls.insert({ title: 'exists' });
    fake.controls.failNext(new Error('stack at /srv/app/dist/db.js:42'));
    const res = await app.inject({ method: 'GET', url: `/api/analyses/${row.id}` });
    expect(res.statusCode).toBe(503);
    expect(res.body).not.toMatch(/\/srv\/app|db\.js/);
  });
});

describe('DELETE /api/analyses/:id', () => {
  it('deletes a record and confirms with { id, deleted: true }', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, title: 'Short lived analysis entry' },
    });
    const id = created.json().data.id as string;

    const del = await app.inject({ method: 'DELETE', url: `/api/analyses/${id}` });
    expect(del.statusCode).toBe(200);
    const payload = del.json();
    expect(payload.success).toBe(true);
    expect(payload.data).toEqual({ id, deleted: true });

    // Gone from history.
    const list = await app.inject({ method: 'GET', url: '/api/analyses?search=Short%20lived' });
    expect(list.json().data.items).toEqual([]);

    // And a follow-up fetch 404s.
    const again = await app.inject({ method: 'GET', url: `/api/analyses/${id}` });
    expect(again.statusCode).toBe(404);
  });

  it('returns 404 when deleting a missing record', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/analyses/${crypto.randomUUID()}`,
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('returns 400 for a malformed id', async () => {
    const res = await app.inject({ method: 'DELETE', url: '/api/analyses/nope' });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 503 without leaking internals when the database is down', async () => {
    const row = fake.controls.insert({ title: 'still here' });
    fake.controls.failNext(new Error('deadlock detected creds=abc'));
    const res = await app.inject({ method: 'DELETE', url: `/api/analyses/${row.id}` });
    expect(res.statusCode).toBe(503);
    expect(res.body).not.toMatch(/deadlock|creds=abc/);
    // Record untouched by the failed operation.
    expect(await persistence.getById(row.id)).not.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Health readiness probe
// ---------------------------------------------------------------------------

describe('GET /api/health — database readiness', () => {
  it('reports database up when the probe succeeds', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const payload = res.json();
    expect(payload.data.database).toBe('up');
    expect(payload.data.status).toBe('ok');
  });

  it('reports degraded (503) when the probe fails', async () => {
    fake.controls.failNext(new Error('too many connections'));
    const res = await app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(503);
    const payload = res.json();
    expect(payload.data.status).toBe('degraded');
    expect(payload.data.database).toBe('down');
    // Same safe shape as the healthy response; no error leakage.
    expect(payload.data.apiVersion).toBe('1.0.0');
    expect(res.body).not.toMatch(/too many connections/);
  });
});
