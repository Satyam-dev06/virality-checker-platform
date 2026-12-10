/**
 * In-memory fake of the Prisma `DbClient` surface used by the persistence
 * service. Implements just enough of `analysis.*`, `$transaction`, and error
 * semantics (P2025 on missing delete) to exercise the REAL persistence logic
 * without a database. No destructive tests run against a real DB.
 */

import { randomUUID } from 'node:crypto';
import type { DbClient } from '../../src/db/prisma';

const PG_INT4_MIN = -2_147_483_648;
const PG_INT4_MAX = 2_147_483_647;
const PG_BIGINT_MIN = -9_223_372_036_854_775_808n;
const PG_BIGINT_MAX = 9_223_372_036_854_775_807n;

function toFakePgInt4(value: unknown, column: string): number | null {
  if (value == null) return null;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < PG_INT4_MIN || value > PG_INT4_MAX) {
    throw new Error(`value "${String(value)}" is out of range for type integer (${column})`);
  }
  return value;
}

function toFakePgBigInt(value: unknown, column: string): bigint | null {
  if (value == null) return null;
  let bi: bigint;
  if (typeof value === 'bigint') {
    bi = value;
  } else if (typeof value === 'number' && Number.isSafeInteger(value)) {
    bi = BigInt(value);
  } else {
    throw new Error(`invalid input syntax for type bigint (${column}): ${String(value)}`);
  }
  if (bi < PG_BIGINT_MIN || bi > PG_BIGINT_MAX) {
    throw new Error(`value "${bi.toString()}" is out of range for type bigint (${column})`);
  }
  return bi;
}

interface Row {
  id: string;
  title: string;
  description: string;
  platform: string;
  category: string;
  targetAudience: string;
  hashtags: string[];
  creatorFollowerCount: number | null;
  historicalViews: bigint | null;
  historicalLikes: bigint | null;
  historicalComments: bigint | null;
  historicalShares: bigint | null;
  overallScore: number;
  potentialLevel: string;
  factorScores: unknown;
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  alternativeHooks: string[];
  contentVariations: string[];
  platformSuggestions: string[];
  isPrototype: boolean;
  historicalDataUsed: boolean;
  userId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

type InsertRow = Omit<
  Row,
  'historicalViews' | 'historicalLikes' | 'historicalComments' | 'historicalShares'
> & {
  historicalViews?: bigint | number | null;
  historicalLikes?: bigint | number | null;
  historicalComments?: bigint | number | null;
  historicalShares?: bigint | number | null;
};

type Where = {
  platform?: string;
  category?: string;
  OR?: Array<{
    title?: { contains: string; mode: 'insensitive' };
    description?: { contains: string; mode: 'insensitive' };
  }>;
};

type OrderBy = Record<string, 'asc' | 'desc'>;

export interface FakeDbControls {
  /** Make the next matching operation throw a generic DB error. */
  failNext(error?: Error): void;
  /** All stored rows, for assertions. */
  rows(): Row[];
  /** Insert a raw row (test convenience). */
  insert(row: Partial<InsertRow>): Row;
  /** Remove every stored row (test isolation between cases). */
  clear(): void;
}

export interface FakeDb {
  client: DbClient;
  controls: FakeDbControls;
}

function matches(row: Row, where: Where): boolean {
  if (where.platform && row.platform !== where.platform) return false;
  if (where.category && row.category !== where.category) return false;
  if (where.OR) {
    const ok = where.OR.some((cond) => {
      const q = (cond.title ?? cond.description)?.contains?.toLowerCase() ?? '';
      if (cond.title) return row.title.toLowerCase().includes(q);
      if (cond.description) return row.description.toLowerCase().includes(q);
      return false;
    });
    if (!ok) return false;
  }
  return true;
}

function sortRows(rows: Row[], orderBy?: OrderBy): Row[] {
  if (!orderBy) return rows;
  const [field, dir] = Object.entries(orderBy)[0] as [
    string,
    'asc' | 'desc',
  ];
  return [...rows].sort((a, b) => {
    const av = a[field as keyof Row];
    const bv = b[field as keyof Row];
    let cmp = 0;
    if (av instanceof Date && bv instanceof Date) cmp = av.getTime() - bv.getTime();
    else if (typeof av === 'number' && typeof bv === 'number') cmp = av - bv;
    else cmp = String(av).localeCompare(String(bv));
    return dir === 'desc' ? -cmp : cmp;
  });
}

export function createFakeDb(): FakeDb {
  const store = new Map<string, Row>();
  let pendingFailure: Error | null = null;

  const maybeFail = (): void => {
    if (pendingFailure) {
      const err = pendingFailure;
      pendingFailure = null;
      throw err;
    }
  };

  const analysis = {
    create: async ({ data }: { data: Record<string, unknown> }): Promise<Row> => {
      maybeFail();
      const now = new Date();
      const row: Row = {
        id: randomUUID(),
        title: String(data.title ?? ''),
        description: String(data.description ?? ''),
        platform: String(data.platform ?? ''),
        category: String(data.category ?? ''),
        targetAudience: String(data.targetAudience ?? ''),
        hashtags: (data.hashtags as string[]) ?? [],
        creatorFollowerCount: toFakePgInt4(data.creatorFollowerCount, 'creator_follower_count'),
        historicalViews: toFakePgBigInt(data.historicalViews, 'historical_views'),
        historicalLikes: toFakePgBigInt(data.historicalLikes, 'historical_likes'),
        historicalComments: toFakePgBigInt(data.historicalComments, 'historical_comments'),
        historicalShares: toFakePgBigInt(data.historicalShares, 'historical_shares'),
        overallScore: Number(data.overallScore ?? 0),
        potentialLevel: String(data.potentialLevel ?? 'low'),
        factorScores: data.factorScores,
        strengths: (data.strengths as string[]) ?? [],
        weaknesses: (data.weaknesses as string[]) ?? [],
        improvements: (data.improvements as string[]) ?? [],
        alternativeHooks: (data.alternativeHooks as string[]) ?? [],
        contentVariations: (data.contentVariations as string[]) ?? [],
        platformSuggestions: (data.platformSuggestions as string[]) ?? [],
        isPrototype: Boolean(data.isPrototype ?? true),
        historicalDataUsed: Boolean(data.historicalDataUsed ?? false),
        userId: null,
        createdAt: now,
        updatedAt: now,
      };
      store.set(row.id, row);
      return row;
    },

    findUnique: async ({ where }: { where: { id: string } }): Promise<Row | null> => {
      maybeFail();
      return store.get(where.id) ?? null;
    },

    count: async ({ where }: { where?: Where } = {}): Promise<number> => {
      maybeFail();
      const all = [...store.values()];
      return where ? all.filter((r) => matches(r, where)).length : all.length;
    },

    findMany: async ({
      where,
      orderBy,
      skip = 0,
      take,
    }: {
      where?: Where;
      orderBy?: OrderBy;
      skip?: number;
      take?: number;
    } = {}): Promise<Row[]> => {
      maybeFail();
      const all = [...store.values()].filter((r) =>
        where ? matches(r, where) : true
      );
      const sorted = sortRows(all, orderBy);
      const sliced = sorted.slice(skip, take !== undefined ? skip + take : undefined);
      return sliced;
    },

    delete: async ({ where }: { where: { id: string } }): Promise<Row> => {
      maybeFail();
      const row = store.get(where.id);
      if (!row) {
        // Mimic Prisma P2025: record to delete does not exist.
        const err = new Error('Record to delete does not exist.') as Error & {
          code: string;
        };
        err.code = 'P2025';
        throw err;
      }
      store.delete(where.id);
      return row;
    },
  };

  const client: DbClient = {
    analysis: analysis as unknown as DbClient['analysis'],
    $queryRaw: (async () => {
      maybeFail();
      return [{ '?column?': 1 }];
    }) as DbClient['$queryRaw'],
    // Prisma's array-form transaction: await each operation in order.
    $transaction: (async (ops: Array<Promise<unknown>>) => {
      return Promise.all(ops);
    }) as unknown as DbClient['$transaction'],
  };

  const controls: FakeDbControls = {
    failNext(error = new Error('connection reset')) {
      pendingFailure = error;
    },
    rows() {
      return [...store.values()];
    },
    insert(partial: Partial<InsertRow>) {
      const now = new Date();
      const row: Row = {
        id: partial.id ?? randomUUID(),
        title: partial.title ?? 'title',
        description: partial.description ?? 'description',
        platform: partial.platform ?? 'x',
        category: partial.category ?? 'Other',
        targetAudience: partial.targetAudience ?? 'General Audience',
        hashtags: partial.hashtags ?? [],
        creatorFollowerCount: partial.creatorFollowerCount ?? null,
        historicalViews: toFakePgBigInt(partial.historicalViews, 'historical_views'),
        historicalLikes: toFakePgBigInt(partial.historicalLikes, 'historical_likes'),
        historicalComments: toFakePgBigInt(partial.historicalComments, 'historical_comments'),
        historicalShares: toFakePgBigInt(partial.historicalShares, 'historical_shares'),
        overallScore: partial.overallScore ?? 50,
        potentialLevel: partial.potentialLevel ?? 'medium',
        factorScores: partial.factorScores ?? {
          hookStrength: 50,
          audienceRelevance: 50,
          novelty: 50,
          shareability: 50,
          emotionalAppeal: 50,
          trendAlignment: 50,
        },
        strengths: partial.strengths ?? [],
        weaknesses: partial.weaknesses ?? [],
        improvements: partial.improvements ?? [],
        alternativeHooks: partial.alternativeHooks ?? [],
        contentVariations: partial.contentVariations ?? [],
        platformSuggestions: partial.platformSuggestions ?? [],
        isPrototype: partial.isPrototype ?? true,
        historicalDataUsed: partial.historicalDataUsed ?? false,
        userId: null,
        createdAt: partial.createdAt ?? now,
        updatedAt: partial.updatedAt ?? now,
      };
      store.set(row.id, row);
      return row;
    },
    clear() {
      store.clear();
      pendingFailure = null;
    },
  };

  return { client, controls };
}
