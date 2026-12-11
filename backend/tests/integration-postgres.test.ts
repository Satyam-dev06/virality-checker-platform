/**
 * Live PostgreSQL 16 integration tests (Phase 4 Step 4.2A: TC-DB-03 through TC-DB-07).
 *
 * Strictly isolated from the mocked unit suite (`npm run test:backend`):
 *  - Fails closed if `DATABASE_URL` does not target `127.0.0.1` on a
 *    non-default (`!== 5432`) isolated test database named `virality_checker_test`.
 *  - Verifies PostgreSQL `inet_server_port() === 5432` and `current_database() === 'virality_checker_test'`.
 *  - Verifies Docker container & volume `qa.run` ownership before stopping or
 *    starting the ephemeral container during `TC-DB-07`.
 */

import { execFileSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  MAX_CREATOR_FOLLOWER_COUNT,
  MAX_HISTORICAL_ENGAGEMENT_METRIC,
} from '@virality/shared';
import { buildApp } from '../src/app';
import { getPrisma } from '../src/db/prisma';

const EXPECTED_DB_NAME = 'virality_checker_test';
const EXPECTED_INTERNAL_PG_PORT = 5432;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function assertVerifiedDatabaseEnv(): URL {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl || rawUrl.trim() === '') {
    throw new Error(
      'Aborting integration suite: DATABASE_URL must be explicitly set to an isolated virality_checker_test container.'
    );
  }
  const parsed = new URL(rawUrl);
  const dbName = parsed.pathname.replace(/^\//, '');
  if (parsed.protocol !== 'postgresql:' && parsed.protocol !== 'postgres:') {
    throw new Error(
      `Aborting integration suite: unsupported protocol "${parsed.protocol}".`
    );
  }
  if (parsed.hostname !== '127.0.0.1') {
    throw new Error(
      `Aborting integration suite: expected loopback host 127.0.0.1, got "${parsed.hostname}".`
    );
  }
  if (parsed.port === '' || parsed.port === '5432') {
    throw new Error(
      `Aborting integration suite: refusing port "${parsed.port}" to protect local dev PostgreSQL.`
    );
  }
  if (dbName !== EXPECTED_DB_NAME) {
    throw new Error(
      `Aborting integration suite: expected database "${EXPECTED_DB_NAME}", got "${dbName}".`
    );
  }
  return parsed;
}

function verifyOwnedDockerContainer(dbPort: string): { containerId: string; runId: string } {
  const containerId = process.env.QA_POSTGRES_CONTAINER_ID?.trim();
  const runId = process.env.QA_POSTGRES_RUN_ID?.trim();
  if (!containerId || !runId) {
    throw new Error(
      'Aborting TC-DB-07: QA_POSTGRES_CONTAINER_ID and QA_POSTGRES_RUN_ID must be provided for ownership-verified container outage tests.'
    );
  }
  const raw = execFileSync('docker', ['inspect', containerId], { encoding: 'utf8' });
  const parsed = JSON.parse(raw) as Array<{
    Id?: string;
    Config?: { Labels?: Record<string, string> };
    Mounts?: Array<{ Name?: string }>;
    NetworkSettings?: {
      Ports?: Record<string, Array<{ HostIp?: string; HostPort?: string }>>;
    };
  }>;
  const info = parsed[0];
  if (!info || info.Id !== containerId) {
    throw new Error(`Aborting: docker inspect ID mismatch for "${containerId}".`);
  }
  const actualRun = info.Config?.Labels?.['qa.run'];
  if (actualRun !== runId) {
    throw new Error(
      `Aborting: container "${containerId}" label qa.run="${actualRun}" does not match "${runId}".`
    );
  }
  const volumeName = info.Mounts?.[0]?.Name;
  if (!volumeName) {
    throw new Error(`Aborting: container "${containerId}" has no named volume mount.`);
  }
  const rawVol = execFileSync('docker', ['volume', 'inspect', volumeName], { encoding: 'utf8' });
  const parsedVol = JSON.parse(rawVol) as Array<{
    Name?: string;
    Labels?: Record<string, string>;
  }>;
  const volInfo = parsedVol[0];
  if (!volInfo || volInfo.Name !== volumeName || volInfo.Labels?.['qa.run'] !== runId) {
    throw new Error(
      `Aborting: volume "${volumeName}" label qa.run="${volInfo?.Labels?.['qa.run']}" does not match "${runId}".`
    );
  }
  const binding = info.NetworkSettings?.Ports?.['5432/tcp']?.[0];
  if (!binding || binding.HostIp !== '127.0.0.1' || binding.HostPort !== dbPort) {
    throw new Error(
      `Aborting: container port mapping "${binding?.HostIp}:${binding?.HostPort}" does not match 127.0.0.1:${dbPort}.`
    );
  }
  return { containerId, runId };
}

let dbUrl: URL;
let app: FastifyInstance;
let prisma: PrismaClient;

beforeAll(async () => {
  dbUrl = assertVerifiedDatabaseEnv();
  // Wire App A to the default getPrisma() singleton just like src/server.ts.
  app = await buildApp({
    logger: false,
    config: { rateLimitMax: 1000, logLevel: 'silent' },
  });
  await app.ready();

  prisma = getPrisma();
  const identity = await prisma.$queryRaw<Array<{ port: number; db: string }>>`
    SELECT inet_server_port()::int AS port, current_database() AS db
  `;
  expect(identity).toHaveLength(1);
  expect(identity[0].port).toBe(EXPECTED_INTERNAL_PG_PORT);
  expect(identity[0].db).toBe(EXPECTED_DB_NAME);

  const viewsCol = await prisma.$queryRaw<Array<{ data_type: string }>>`
    SELECT data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'analyses'
      AND column_name = 'historical_views'
  `;
  expect(viewsCol[0]?.data_type).toBe('bigint');
});

afterAll(async () => {
  if (app) {
    await app.close();
  }
});

beforeEach(async () => {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "analyses" RESTART IDENTITY');
});

// ---------------------------------------------------------------------------
// TC-DB-03 — Real PostgreSQL BIGINT persistence and JSON round-trip
// ---------------------------------------------------------------------------

describe('TC-DB-03 — real PostgreSQL BIGINT persistence and JSON round-trip', () => {
  it('persists MAX follower & BIGINT historical metrics and returns safe JSON numbers', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        creatorFollowerCount: MAX_CREATOR_FOLLOWER_COUNT, // 2_000_000_000 (INT4 safe)
        historicalEngagement: {
          views: MAX_HISTORICAL_ENGAGEMENT_METRIC, // 1_000_000_000_000 (> INT4_MAX)
          likes: 5_000_000_000, // > INT4_MAX
          comments: 0,
          shares: 2_147_483_648, // INT4_MAX + 1
        },
      },
    });

    expect(res.statusCode).toBe(200);
    const created = res.json();
    expect(created.success).toBe(true);
    expect(created.data.id).toMatch(UUID_RE);
    expect(created.data.creatorFollowerCount).toBe(2_000_000_000);
    expect(created.data.historicalDataUsed).toBe(true);
    expect(created.data.historicalEngagement).toEqual({
      views: 1_000_000_000_000,
      likes: 5_000_000_000,
      comments: 0,
      shares: 2_147_483_648,
    });

    // Verify the live PostgreSQL row actually stores native BIGINT values.
    const dbRow = await prisma.analysis.findUnique({ where: { id: created.data.id } });
    expect(dbRow).not.toBeNull();
    expect(typeof dbRow?.historicalViews).toBe('bigint');
    expect(dbRow?.historicalViews).toBe(1_000_000_000_000n);
    expect(dbRow?.historicalLikes).toBe(5_000_000_000n);
    expect(dbRow?.historicalComments).toBe(0n);
    expect(dbRow?.historicalShares).toBe(2_147_483_648n);
    expect(dbRow?.creatorFollowerCount).toBe(2_000_000_000);

    // Round-trip over GET detail and list endpoints cleanly as JSON numbers.
    const getRes = await app.inject({ method: 'GET', url: `/api/analyses/${created.data.id}` });
    expect(getRes.statusCode).toBe(200);
    const fetched = getRes.json();
    expect(fetched.data.historicalDataUsed).toBe(true);
    expect(fetched.data.historicalEngagement).toEqual({
      views: 1_000_000_000_000,
      likes: 5_000_000_000,
      comments: 0,
      shares: 2_147_483_648,
    });
    expect(fetched.data.creatorFollowerCount).toBe(2_000_000_000);

    const listRes = await app.inject({ method: 'GET', url: '/api/analyses' });
    expect(listRes.statusCode).toBe(200);
    const listBody = listRes.json();
    expect(listBody.data.total).toBe(1);
    expect(listBody.data.items[0].historicalEngagement).toEqual({
      views: 1_000_000_000_000,
      likes: 5_000_000_000,
      comments: 0,
      shares: 2_147_483_648,
    });
  });
});

// ---------------------------------------------------------------------------
// TC-DB-04 — Zero engagement vs absent historical engagement
// ---------------------------------------------------------------------------

describe('TC-DB-04 — distinguish zero engagement from absent historical engagement', () => {
  it('preserves stored 0s with historicalDataUsed=false vs NULL omission when absent', async () => {
    const zeroRes = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        title: 'Zero engagement metrics test',
        historicalEngagement: { views: 0, likes: 0, comments: 0, shares: 0 },
      },
    });
    expect(zeroRes.statusCode).toBe(200);
    const zeroCreated = zeroRes.json();
    expect(zeroCreated.data.historicalDataUsed).toBe(false);
    expect(zeroCreated.data.historicalEngagement).toEqual({
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
    });

    const absentRes = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: {
        ...VALID_BODY,
        title: 'Absent historical engagement test',
      },
    });
    expect(absentRes.statusCode).toBe(200);
    const absentCreated = absentRes.json();
    expect(absentCreated.data.historicalDataUsed).toBe(false);
    expect(absentCreated.data.historicalEngagement).toBeUndefined();

    const getZero = await app.inject({
      method: 'GET',
      url: `/api/analyses/${zeroCreated.data.id}`,
    });
    expect(getZero.statusCode).toBe(200);
    expect(getZero.json().data.historicalDataUsed).toBe(false);
    expect(getZero.json().data.historicalEngagement).toEqual({
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
    });

    const getAbsent = await app.inject({
      method: 'GET',
      url: `/api/analyses/${absentCreated.data.id}`,
    });
    expect(getAbsent.statusCode).toBe(200);
    expect(getAbsent.json().data.historicalDataUsed).toBe(false);
    expect(getAbsent.json().data.historicalEngagement).toBeUndefined();

    const absentRow = await prisma.analysis.findUnique({
      where: { id: absentCreated.data.id },
    });
    expect(absentRow?.historicalViews).toBeNull();
    expect(absentRow?.historicalLikes).toBeNull();
    expect(absentRow?.historicalComments).toBeNull();
    expect(absentRow?.historicalShares).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// TC-DB-05 — Case-insensitive search, filters, sort, pagination & $transaction
// ---------------------------------------------------------------------------

describe('TC-DB-05 — PostgreSQL search, filters, sorting, pagination, and $transaction', () => {
  it('supports ILIKE case-insensitive search, combined filters, sorting, and disjoint pages', async () => {
    const baseMs = Date.UTC(2026, 11, 1, 10, 0, 0);
    const platforms = ['youtube-shorts', 'instagram-reels', 'linkedin', 'x'] as const;
    const categories = ['Tech & Innovation', 'Marketing', 'Education'] as const;

    for (let i = 0; i < 15; i += 1) {
      const hasQuantumInTitle = i === 1 || i === 4;
      const hasQuantumInDesc = i === 9;
      await prisma.analysis.create({
        data: {
          title: hasQuantumInTitle
            ? `QuAnTuM Growth Case ${i + 1}`
            : `Standard Creator Idea ${i + 1}`,
          description: hasQuantumInDesc
            ? 'Deep dive explaining QUANTUM hook mechanics for creators across platforms.'
            : 'Practical breakdown of audience retention loops and clear value delivery.',
          platform: platforms[i % platforms.length],
          category: categories[i % categories.length],
          targetAudience: 'Creators',
          hashtags: ['#qa'],
          overallScore: 25 + i * 4.5, // monotonically increasing 25.0 .. 88.0
          potentialLevel: i >= 10 ? 'high' : i >= 4 ? 'medium' : 'low',
          factorScores: {
            hookStrength: 50,
            audienceRelevance: 50,
            novelty: 50,
            shareability: 50,
            emotionalAppeal: 50,
            trendAlignment: 50,
          },
          strengths: ['Good structure'],
          weaknesses: [],
          improvements: [],
          alternativeHooks: ['Hook A'],
          contentVariations: ['Short clip'],
          platformSuggestions: [],
          isPrototype: true,
          historicalDataUsed: false,
          createdAt: new Date(baseMs + i * 60_000),
        },
      });
    }

    // Search across title and description case-insensitively (`ILIKE`).
    const searchRes = await app.inject({
      method: 'GET',
      url: '/api/analyses?search=quantum',
    });
    expect(searchRes.statusCode).toBe(200);
    const searchBody = searchRes.json();
    expect(searchBody.data.total).toBe(3);
    expect(searchBody.data.items).toHaveLength(3);

    // Combined platform + category filter + ascending overallScore sort.
    const filterRes = await app.inject({
      method: 'GET',
      url: '/api/analyses?platform=youtube-shorts&category=Tech%20%26%20Innovation&sortBy=overallScore&sortOrder=asc',
    });
    expect(filterRes.statusCode).toBe(200);
    const filterBody = filterRes.json();
    expect(filterBody.data.total).toBe(2);
    expect(filterBody.data.items.map((x: { viralityScore: number }) => x.viralityScore)).toEqual([
      25, 79,
    ]);
    for (const item of filterBody.data.items) {
      expect(item.platform).toBe('youtube-shorts');
      expect(item.category).toBe('Tech & Innovation');
    }

    // Disjoint deterministic pagination (`page=1` vs `page=2`, newest createdAt first).
    const page1Res = await app.inject({
      method: 'GET',
      url: '/api/analyses?page=1&pageSize=10',
    });
    const page2Res = await app.inject({
      method: 'GET',
      url: '/api/analyses?page=2&pageSize=10',
    });
    expect(page1Res.statusCode).toBe(200);
    expect(page2Res.statusCode).toBe(200);
    const p1 = page1Res.json().data;
    const p2 = page2Res.json().data;

    expect(p1.total).toBe(15);
    expect(p1.totalPages).toBe(2);
    expect(p1.items).toHaveLength(10);
    expect(p2.items).toHaveLength(5);
    expect(p1.items[0].viralityScore).toBe(88);
    expect(p2.items[4].viralityScore).toBe(25);

    const p1Ids = new Set(p1.items.map((x: { id: string }) => x.id));
    for (const item of p2.items) {
      expect(p1Ids.has(item.id)).toBe(false);
    }
  });
});

// ---------------------------------------------------------------------------
// TC-DB-06 — Deletion and Prisma P2025 not-found behavior
// ---------------------------------------------------------------------------

describe('TC-DB-06 — deletion and Prisma P2025 not-found lifecycle', () => {
  it('deletes once cleanly and returns 404 NOT_FOUND on duplicate delete and subsequent get', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    expect(createRes.statusCode).toBe(200);
    const id = createRes.json().data.id as string;

    const del1 = await app.inject({ method: 'DELETE', url: `/api/analyses/${id}` });
    expect(del1.statusCode).toBe(200);
    expect(del1.json().data).toEqual({ id, deleted: true });

    // Second delete triggers real PrismaClient P2025 mapped to 404.
    const del2 = await app.inject({ method: 'DELETE', url: `/api/analyses/${id}` });
    expect(del2.statusCode).toBe(404);
    expect(del2.json().success).toBe(false);
    expect(del2.json().error.code).toBe('NOT_FOUND');

    const getAfter = await app.inject({ method: 'GET', url: `/api/analyses/${id}` });
    expect(getAfter.statusCode).toBe(404);
    expect(getAfter.json().error.code).toBe('NOT_FOUND');
  });
});

// ---------------------------------------------------------------------------
// TC-DB-07 — DB outage, bounded pool recovery (App A), and independent
//             permanent-failure instances (App B / App C)
// ---------------------------------------------------------------------------

describe('TC-DB-07 — database outage, bounded Prisma pool recovery, and permanent failures', () => {
  it('recovers automatically on the same Fastify + PrismaClient instance after container restart and isolates permanent failure tests', async () => {
    const { containerId } = verifyOwnedDockerContainer(dbUrl.port);

    // Baseline healthy check on App A (existing singleton PrismaClient).
    const healthBefore = await app.inject({ method: 'GET', url: '/api/health' });
    expect(healthBefore.statusCode).toBe(200);
    expect(healthBefore.json().data.database).toBe('up');

    const analyzeBefore = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: VALID_BODY,
    });
    expect(analyzeBefore.statusCode).toBe(200);

    // Part A: Stop the verified ephemeral container and measure outage detection.
    execFileSync('docker', ['stop', containerId], { stdio: 'ignore' });
    let outageDetectedMs = 0;

    try {
      const outageStart = Date.now();
      const healthDuringOutage = await app.inject({ method: 'GET', url: '/api/health' });
      outageDetectedMs = Date.now() - outageStart;
      expect(healthDuringOutage.statusCode).toBe(503);
      expect(healthDuringOutage.json().data.database).toBe('down');

      const postDuringOutage = await app.inject({
        method: 'POST',
        url: '/api/analyze',
        payload: VALID_BODY,
      });
      expect(postDuringOutage.statusCode).toBe(503);
      expect(postDuringOutage.json().error.code).toBe('SERVICE_UNAVAILABLE');
      expect(postDuringOutage.body).not.toMatch(/virality_qa|virality_qa_pw|127\.0\.0\.1|postgresql:|P1001|SELECT/i);

      const listDuringOutage = await app.inject({ method: 'GET', url: '/api/analyses' });
      expect(listDuringOutage.statusCode).toBe(503);
      expect(listDuringOutage.json().error.code).toBe('SERVICE_UNAVAILABLE');
      expect(listDuringOutage.body).not.toMatch(/virality_qa|virality_qa_pw|127\.0\.0\.1|postgresql:|P1001|SELECT/i);

      // Part A2: Exhaust a short bounded check while container stays stopped -> stays 503.
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        await sleep(300);
        const stillDown = await app.inject({ method: 'GET', url: '/api/health' });
        expect(stillDown.statusCode).toBe(503);
        expect(stillDown.json().data.database).toBe('down');
      }
    } finally {
      // Restart the SAME container so App A's existing PrismaClient pool can recover cleanly.
      execFileSync('docker', ['start', containerId], { stdio: 'ignore' });
    }

    // Part A recovery: bounded retries on SAME Fastify + PrismaClient (max 10 attempts, <= 15s).
    const maxAttempts = 10;
    const retryIntervalMs = 750;
    const maxBudgetMs = 15_000;
    const recoveryStart = Date.now();
    let recovered = false;
    let attemptsUsed = 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      if (Date.now() - recoveryStart > maxBudgetMs) break;
      attemptsUsed = attempt;
      const probe = await app.inject({ method: 'GET', url: '/api/health' });
      if (probe.statusCode === 200 && probe.json().data.database === 'up') {
        recovered = true;
        break;
      }
      await sleep(retryIntervalMs);
    }
    const recoveryElapsedMs = Date.now() - recoveryStart;

    console.info(
      `[TC-DB-07] outageDetectMs=${outageDetectedMs} recoveryAttempts=${attemptsUsed} recoveryElapsedMs=${recoveryElapsedMs} recovered=${recovered}`
    );

    expect(recovered).toBe(true);
    expect(recoveryElapsedMs).toBeLessThanOrEqual(maxBudgetMs);

    // Confirm subsequent writes and reads work on the same App A + PrismaClient instance.
    const analyzeAfter = await app.inject({
      method: 'POST',
      url: '/api/analyze',
      payload: { ...VALID_BODY, title: 'Post-recovery persisted analysis' },
    });
    expect(analyzeAfter.statusCode).toBe(200);
    const recoveredId = analyzeAfter.json().data.id as string;

    const fetchAfter = await app.inject({
      method: 'GET',
      url: `/api/analyses/${recoveredId}`,
    });
    expect(fetchAfter.statusCode).toBe(200);
    expect(fetchAfter.json().data.title).toBe('Post-recovery persisted analysis');

    // Part B1: Independent App B configured with invalid credentials (does not mutate App A Prisma).
    const badCredsUrl = new URL(dbUrl.toString());
    badCredsUrl.password = 'invalid_qa_secret_999';
    const clientB = new PrismaClient({
      datasources: { db: { url: badCredsUrl.toString() } },
      log: [],
    });
    const appB = await buildApp({
      logger: false,
      config: { rateLimitMax: 1000, logLevel: 'silent' },
      db: clientB,
    });
    try {
      await expect(clientB.$queryRaw`SELECT 1`).rejects.toThrow(/authentication|P1000/i);
      await appB.ready();
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const h = await appB.inject({ method: 'GET', url: '/api/health' });
        expect(h.statusCode).toBe(503);
        expect(h.json().data.database).toBe('down');
      }
      const bPost = await appB.inject({
        method: 'POST',
        url: '/api/analyze',
        payload: VALID_BODY,
      });
      expect(bPost.statusCode).toBe(503);
      expect(bPost.json().error.code).toBe('SERVICE_UNAVAILABLE');
      expect(bPost.body).not.toMatch(/invalid_qa_secret_999|127\.0\.0\.1|postgresql:|P1000|authentication/i);

      const bList = await appB.inject({ method: 'GET', url: '/api/analyses' });
      expect(bList.statusCode).toBe(503);
      expect(bList.json().error.code).toBe('SERVICE_UNAVAILABLE');
      expect(bList.body).not.toMatch(/invalid_qa_secret_999|127\.0\.0\.1|postgresql:|P1000|authentication/i);
    } finally {
      await appB.close();
      await clientB.$disconnect();
    }

    // Part B2: Independent App C configured with a nonexistent database name.
    const missingDbUrl = new URL(dbUrl.toString());
    missingDbUrl.pathname = '/nonexistent_virality_qa_db';
    const clientC = new PrismaClient({
      datasources: { db: { url: missingDbUrl.toString() } },
      log: [],
    });
    const appC = await buildApp({
      logger: false,
      config: { rateLimitMax: 1000, logLevel: 'silent' },
      db: clientC,
    });
    try {
      await expect(clientC.$queryRaw`SELECT 1`).rejects.toThrow(/does not exist|P1003/i);
      await appC.ready();
      for (let attempt = 1; attempt <= 3; attempt += 1) {
        const h = await appC.inject({ method: 'GET', url: '/api/health' });
        expect(h.statusCode).toBe(503);
        expect(h.json().data.database).toBe('down');
      }
      const cPost = await appC.inject({
        method: 'POST',
        url: '/api/analyze',
        payload: VALID_BODY,
      });
      expect(cPost.statusCode).toBe(503);
      expect(cPost.json().error.code).toBe('SERVICE_UNAVAILABLE');
      expect(cPost.body).not.toMatch(/nonexistent_virality_qa_db|127\.0\.0\.1|postgresql:|P1003|3D000/i);

      const cList = await appC.inject({ method: 'GET', url: '/api/analyses' });
      expect(cList.statusCode).toBe(503);
      expect(cList.json().error.code).toBe('SERVICE_UNAVAILABLE');
      expect(cList.body).not.toMatch(/nonexistent_virality_qa_db|127\.0\.0\.1|postgresql:|P1003|3D000/i);
    } finally {
      await appC.close();
      await clientC.$disconnect();
    }
  });
});
