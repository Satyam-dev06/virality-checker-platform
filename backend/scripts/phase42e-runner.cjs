const { randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { buildApp } = require('../src/app.ts');
const { getPrisma, disconnectPrisma } = require('../src/db/prisma.ts');

const validBody = {
  title: 'A practical productivity tip',
  description: 'A concise example that explains a useful productivity workflow.',
  platform: 'youtube-shorts',
  category: 'Tech & Innovation',
  targetAudience: 'Professionals',
};
const result = {};
let app;
let baseUrl;

async function jsonRequest(path, init) {
  const response = await fetch(baseUrl + path, {
    signal: AbortSignal.timeout(15000),
    ...init,
  });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: response.status, text, json };
}

function percentiles(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const nearestRank = (percentile) =>
    sorted[Math.max(0, Math.ceil(percentile * sorted.length) - 1)];
  const round = (value) => Number(value.toFixed(2));
  return {
    minMs: round(sorted[0]),
    p50Ms: round(nearestRank(0.5)),
    p95Ms: round(nearestRank(0.95)),
    maxMs: round(sorted[sorted.length - 1]),
  };
}

async function benchmark(count, request, validate) {
  const latencies = [];
  let errorCount = 0;
  const errorSamples = [];

  for (let index = 0; index < count; index++) {
    const started = performance.now();
    try {
      const response = await request();
      const text = await response.text();
      latencies.push(performance.now() - started);
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
      if (!response.ok || (validate && !validate(json))) {
        errorCount++;
        if (errorSamples.length < 3) {
          errorSamples.push({ status: response.status, body: text.slice(0, 500) });
        }
      }
    } catch (error) {
      latencies.push(performance.now() - started);
      errorCount++;
      if (errorSamples.length < 3) errorSamples.push({ error: String(error) });
    }
  }

  return {
    requests: count,
    ...percentiles(latencies),
    errorCount,
    errorSamples,
  };
}

(async () => {
  const connectionUrl = new URL(process.env.DATABASE_URL || '');
  if (
    connectionUrl.hostname !== '127.0.0.1' ||
    connectionUrl.port !== '55432' ||
    connectionUrl.username !== 'phase42e' ||
    connectionUrl.pathname !== '/phase42e'
  ) {
    throw new Error(
      'Abort: DATABASE_URL must target the approved loopback-only Phase 4.2E database'
    );
  }

  const prisma = getPrisma();
  const identityRows =
    await prisma.$queryRaw`SELECT current_database() AS database, current_user AS role, inet_server_port() AS port, current_schema() AS schema`;
  const identity = identityRows[0];
  if (
    identity.database !== 'phase42e' ||
    identity.role !== 'phase42e' ||
    Number(identity.port) !== 5432 ||
    identity.schema !== 'public'
  ) {
    throw new Error(
      `Abort: unexpected SQL identity: ${JSON.stringify(identity)}`
    );
  }

  const relationRows =
    await prisma.$queryRaw`SELECT to_regclass('public.analyses')::text AS relation`;
  if (relationRows[0].relation !== 'analyses') {
    throw new Error('Abort: expected analyses table is missing');
  }

  const initialCount = await prisma.analysis.count();
  if (initialCount !== 0) {
    throw new Error(
      `Abort: isolated database was not empty before testing; row count=${initialCount}`
    );
  }
  result.databasePreflight = {
    database: identity.database,
    role: identity.role,
    tcpPort: Number(identity.port),
    schema: identity.schema,
    relation: relationRows[0].relation,
    initialRows: initialCount,
  };

  app = await buildApp({
    logger: false,
    config: { rateLimitMax: 1000, rateLimitWindowMs: 60000 },
  });
  baseUrl = await app.listen({ host: '127.0.0.1', port: 0 });

  const injectionTitle = '"<script>alert(1)</script>; DROP TABLE analyses;--';
  const injectionResponse = await jsonRequest('/api/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...validBody, title: injectionTitle }),
  });
  const injectionId = injectionResponse.json?.data?.id;
  const injectionSearch = await jsonRequest('/api/analyses?search=DROP');
  const injectionRow = injectionId
    ? await prisma.analysis.findUnique({ where: { id: injectionId } })
    : null;
  const relationAfterInjection =
    await prisma.$queryRaw`SELECT to_regclass('public.analyses')::text AS relation`;

  result.TC_SEC_04 = {
    postStatus: injectionResponse.status,
    responseTitlePreserved:
      injectionResponse.json?.data?.title === injectionTitle,
    searchStatus: injectionSearch.status,
    searchReturnedExactTitle:
      injectionSearch.json?.data?.items?.some(
        (item) => item.title === injectionTitle
      ) === true,
    insertedRowTitlePreserved: injectionRow?.title === injectionTitle,
    analysesTable: relationAfterInjection[0].relation,
    rowCount: await prisma.analysis.count(),
  };
  if (
    injectionResponse.status !== 200 ||
    !result.TC_SEC_04.responseTitlePreserved ||
    injectionSearch.status !== 200 ||
    !result.TC_SEC_04.searchReturnedExactTitle ||
    !result.TC_SEC_04.insertedRowTitlePreserved ||
    relationAfterInjection[0].relation !== 'analyses'
  ) {
    throw new Error(`TC-SEC-04 assertion failed: ${JSON.stringify(result.TC_SEC_04)}`);
  }

  result.TC_SEC_05A = [];
  for (const page of ['2147483647', '999999999999']) {
    const response = await jsonRequest(`/api/analyses?page=${page}`);
    result.TC_SEC_05A.push({
      page,
      status: response.status,
      responseBody: response.text,
    });
  }
  const relationAfterPagination =
    await prisma.$queryRaw`SELECT to_regclass('public.analyses')::text AS relation`;
  result.TC_SEC_05A_databaseIntegrity = {
    analysesTable: relationAfterPagination[0].relation,
    rowCount: await prisma.analysis.count(),
    injectionRowStillPresent: Boolean(
      await prisma.analysis.findUnique({ where: { id: injectionId } })
    ),
  };

  const analysisBody = {
    ...validBody,
    title: 'Benchmark submission: five creator productivity ideas',
    description:
      'A practical guide to five productivity ideas for online creators with examples and takeaways.',
  };
  result.TC_PERF_01_bodyBytes = Buffer.byteLength(
    JSON.stringify(analysisBody),
    'utf8'
  );
  result.TC_PERF_01 = await benchmark(
    50,
    () =>
      fetch(`${baseUrl}/api/analyze`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(analysisBody),
        signal: AbortSignal.timeout(15000),
      }),
    (json) => json?.success === true
  );

  const now = Date.now();
  const seed = Array.from({ length: 1000 }, (_, index) => {
    const timestamp = new Date(now - index * 1000);
    return {
      id: randomUUID(),
      title: `Phase 4.2E benchmark content ${String(index).padStart(4, '0')}`,
      description:
        'Synthetic benchmark record for isolated list and search performance measurements.',
      platform: 'instagram-reels',
      category: 'Tech & Innovation',
      targetAudience: 'Benchmark users',
      hashtags: ['benchmark'],
      overallScore: index % 101,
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
      historicalDataUsed: false,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });
  const seeded = await prisma.analysis.createMany({ data: seed });
  const query =
    '/api/analyses?page=1&pageSize=20&platform=instagram-reels&category=Tech%20%26%20Innovation&sortBy=overallScore&sortOrder=desc&search=benchmark';
  const listCheck = await jsonRequest(query);
  result.TC_PERF_02_seededRows = seeded.count;
  result.TC_PERF_02_initialListContract = {
    status: listCheck.status,
    total: listCheck.json?.data?.total,
    returnedItems: listCheck.json?.data?.items?.length,
  };
  result.TC_PERF_02 = await benchmark(
    30,
    () => fetch(baseUrl + query, { signal: AbortSignal.timeout(15000) }),
    (json) =>
      json?.success === true &&
      json?.data?.items?.length === 20 &&
      json?.data?.total === 1000
  );
  result.TC_PERF_02_explain =
    await prisma.$queryRaw`EXPLAIN SELECT id FROM analyses WHERE platform = 'instagram-reels' AND category = 'Tech & Innovation' AND (title ILIKE '%benchmark%' OR description ILIKE '%benchmark%') ORDER BY overall_score DESC LIMIT 20 OFFSET 0`;
  result.TC_PERF_02_indexes =
    await prisma.$queryRaw`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = 'public' AND tablename = 'analyses' ORDER BY indexname`;

  result.TC_PERF_03 = await benchmark(
    50,
    () => fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(15000) }),
    (json) => json?.success === true && json?.data?.status === 'ok'
  );

  const finalIdentityRows =
    await prisma.$queryRaw`SELECT current_database() AS database, current_user AS role, inet_server_port() AS port, current_schema() AS schema`;
  const finalRelation =
    await prisma.$queryRaw`SELECT to_regclass('public.analyses')::text AS relation`;
  result.databasePostflight = {
    database: finalIdentityRows[0].database,
    role: finalIdentityRows[0].role,
    tcpPort: Number(finalIdentityRows[0].port),
    schema: finalIdentityRows[0].schema,
    totalRowsAfterTests: await prisma.analysis.count(),
    analysesRelation: finalRelation[0].relation,
  };
  console.log(JSON.stringify(result, null, 2));
})()
  .catch((error) => {
    console.error(error?.stack || String(error));
    process.exitCode = 1;
  })
  .finally(async () => {
    if (app) await app.close();
    else await disconnectPrisma();
  });
