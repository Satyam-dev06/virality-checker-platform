/**
 * Analysis persistence service (Phase 4).
 *
 * A thin, Prisma-backed data-access layer for analysis records. It depends on
 * the narrow `DbClient` interface (not a concrete PrismaClient) so tests can
 * substitute an in-memory fake and run the real logic without a database.
 *
 * Responsibilities:
 *  - save a completed analysis
 *  - get by id, list with pagination + search/filter/sort
 *  - delete by id
 *  - validate pagination/filter parameters
 *  - return consistent, typed errors (never leak SQL/stack traces)
 *
 * Design choices:
 *  - Input validation happens here (not only at the route schema) so every
 *    caller gets the same guarantees.
 *  - All list parameters are validated and clamped to safe bounds to prevent
 *    abuse (e.g. enormous `take` values).
 *  - DB errors are wrapped in `PersistenceError` with a stable code so the
 *    route layer can map them to status codes without inspecting Prisma types.
 */

import type { Prisma } from '@prisma/client';
import type { DbClient } from '../db/prisma';
import {
  MAX_CREATOR_FOLLOWER_COUNT,
  MAX_HISTORICAL_ENGAGEMENT_METRIC,
} from '../schemas/analysis.schema';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** The six factor scores, stored as a JSON object in the DB. */
export interface FactorScores {
  hookStrength: number;
  audienceRelevance: number;
  novelty: number;
  shareability: number;
  emotionalAppeal: number;
  trendAlignment: number;
}

/** Shape returned by the service — mirrors the API's analysis shape. */
export interface PersistedAnalysis {
  id: string;
  title: string;
  description: string;
  platform: string;
  category: string;
  targetAudience: string;
  hashtags: string[];
  creatorFollowerCount?: number;

  historicalEngagement?: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
  };

  overallScore: number;
  potentialLevel: 'low' | 'medium' | 'high';
  factorScores: FactorScores;

  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  alternativeHooks: string[];
  contentVariations: string[];
  platformSuggestions: string[];

  isPrototype: boolean;
  historicalDataUsed: boolean;

  createdAt: string;
  updatedAt: string;
}

/** Input to `create` — timestamps and id are assigned by the service/DB. */
export interface CreateAnalysisInput {
  title: string;
  description: string;
  platform: string;
  category: string;
  targetAudience: string;
  hashtags: string[];
  creatorFollowerCount?: number;
  historicalEngagement?: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
  };
  overallScore: number;
  potentialLevel: 'low' | 'medium' | 'high';
  factorScores: FactorScores;
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  alternativeHooks: string[];
  contentVariations: string[];
  platformSuggestions: string[];
  isPrototype: boolean;
  historicalDataUsed: boolean;
}

export type SortField = 'createdAt' | 'overallScore';
export type SortOrder = 'asc' | 'desc';

export interface ListAnalysesParams {
  page?: number;
  pageSize?: number;
  search?: string;
  platform?: string;
  category?: string;
  sortBy?: SortField;
  sortOrder?: SortOrder;
}

export interface ListAnalysesResult {
  items: PersistedAnalysis[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type PersistenceErrorCode =
  | 'NOT_FOUND'
  | 'INVALID_ARGUMENT'
  | 'DATABASE_ERROR';

/** Typed error carrying a stable, client-safe code. */
export class PersistenceError extends Error {
  readonly code: PersistenceErrorCode;
  constructor(code: PersistenceErrorCode, message: string) {
    super(message);
    this.name = 'PersistenceError';
    this.code = code;
  }
}

export interface AnalysisPersistence {
  create(input: CreateAnalysisInput): Promise<PersistedAnalysis>;
  getById(id: string): Promise<PersistedAnalysis | null>;
  list(params: ListAnalysesParams): Promise<ListAnalysesResult>;
  delete(id: string): Promise<boolean>;
}

// ---------------------------------------------------------------------------
// Validation constants
// ---------------------------------------------------------------------------

export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 20;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SEARCH_LEN = 200;

// ---------------------------------------------------------------------------
// Mapping helpers (DB row <-> service shape)
// ---------------------------------------------------------------------------

type Row = {
  id: string;
  title: string;
  description: string;
  platform: string;
  category: string;
  targetAudience: string;
  hashtags: string[];
  creatorFollowerCount: number | null;
  historicalViews: bigint | number | null;
  historicalLikes: bigint | number | null;
  historicalComments: bigint | number | null;
  historicalShares: bigint | number | null;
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
  createdAt: Date;
  updatedAt: Date;
};

const MAX_SAFE_INT_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

const HISTORICAL_METRIC_FIELDS = [
  ['views', 'historicalViews'],
  ['likes', 'historicalLikes'],
  ['comments', 'historicalComments'],
  ['shares', 'historicalShares'],
] as const;

function fromStoredBigInt(
  value: bigint | number | null | undefined,
  fieldName: string
): number | undefined {
  if (value == null) return undefined;
  if (typeof value === 'bigint') {
    if (value < 0n || value > MAX_SAFE_INT_BIGINT) {
      throw new PersistenceError(
        'DATABASE_ERROR',
        `Stored ${fieldName} value is outside safe integer range.`
      );
    }
    return Number(value);
  }
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new PersistenceError(
      'DATABASE_ERROR',
      `Stored ${fieldName} value is outside safe integer range.`
    );
  }
  return value;
}

function toSafeInt(
  value: number | undefined,
  max: number,
  fieldName: string
): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0 || value > max) {
    throw new PersistenceError(
      'INVALID_ARGUMENT',
      `${fieldName} must be a safe integer between 0 and ${max}.`
    );
  }
  return value === 0 ? 0 : value;
}

function toStoredBigInt(
  value: number | undefined,
  fieldName: string
): bigint | undefined {
  const safe = toSafeInt(value, MAX_HISTORICAL_ENGAGEMENT_METRIC, fieldName);
  return safe === undefined ? undefined : BigInt(safe);
}

function toPersisted(row: Row): PersistedAnalysis {
  const historical: NonNullable<PersistedAnalysis['historicalEngagement']> = {};
  for (const [metricKey, rowKey] of HISTORICAL_METRIC_FIELDS) {
    const parsed = fromStoredBigInt(row[rowKey], rowKey);
    if (parsed !== undefined) {
      historical[metricKey] = parsed;
    }
  }

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    platform: row.platform,
    category: row.category,
    targetAudience: row.targetAudience,
    hashtags: row.hashtags ?? [],
    ...(row.creatorFollowerCount != null && {
      creatorFollowerCount: row.creatorFollowerCount,
    }),
    ...(Object.keys(historical).length > 0 && { historicalEngagement: historical }),
    overallScore: row.overallScore,
    potentialLevel: row.potentialLevel as 'low' | 'medium' | 'high',
    factorScores: row.factorScores as FactorScores,
    strengths: row.strengths ?? [],
    weaknesses: row.weaknesses ?? [],
    improvements: row.improvements ?? [],
    alternativeHooks: row.alternativeHooks ?? [],
    contentVariations: row.contentVariations ?? [],
    platformSuggestions: row.platformSuggestions ?? [],
    isPrototype: row.isPrototype,
    historicalDataUsed: row.historicalDataUsed,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

function assertPositiveInt(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new PersistenceError(
      'INVALID_ARGUMENT',
      `${name} must be a positive integer.`
    );
  }
  return value;
}

function validateId(id: unknown): string {
  if (typeof id !== 'string' || !UUID_RE.test(id)) {
    throw new PersistenceError(
      'INVALID_ARGUMENT',
      'id must be a valid UUID.'
    );
  }
  return id;
}

/** Normalize and validate list params; throws INVALID_ARGUMENT on bad input. */
export function normalizeListParams(
  params: ListAnalysesParams = {}
): Required<Omit<ListAnalysesParams, 'search' | 'platform' | 'category'>> & {
  search?: string;
  platform?: string;
  category?: string;
} {
  const page = params.page === undefined ? 1 : assertPositiveInt(params.page, 'page');
  const pageSize =
    params.pageSize === undefined
      ? DEFAULT_PAGE_SIZE
      : assertPositiveInt(params.pageSize, 'pageSize');

  if (pageSize > MAX_PAGE_SIZE) {
    throw new PersistenceError(
      'INVALID_ARGUMENT',
      `pageSize must be at most ${MAX_PAGE_SIZE}.`
    );
  }

  const sortBy: SortField = params.sortBy ?? 'createdAt';
  if (sortBy !== 'createdAt' && sortBy !== 'overallScore') {
    throw new PersistenceError(
      'INVALID_ARGUMENT',
      "sortBy must be 'createdAt' or 'overallScore'."
    );
  }

  const sortOrder: SortOrder = params.sortOrder ?? 'desc';
  if (sortOrder !== 'asc' && sortOrder !== 'desc') {
    throw new PersistenceError(
      'INVALID_ARGUMENT',
      "sortOrder must be 'asc' or 'desc'."
    );
  }

  const out: ReturnType<typeof normalizeListParams> = { page, pageSize, sortBy, sortOrder };

  if (params.search !== undefined && params.search !== '') {
    if (typeof params.search !== 'string' || params.search.length > MAX_SEARCH_LEN) {
      throw new PersistenceError(
        'INVALID_ARGUMENT',
        `search must be a string of at most ${MAX_SEARCH_LEN} characters.`
      );
    }
    out.search = params.search.trim();
  }
  if (params.platform !== undefined && params.platform !== '') {
    if (typeof params.platform !== 'string') {
      throw new PersistenceError('INVALID_ARGUMENT', 'platform must be a string.');
    }
    out.platform = params.platform.trim();
  }
  if (params.category !== undefined && params.category !== '') {
    if (typeof params.category !== 'string') {
      throw new PersistenceError('INVALID_ARGUMENT', 'category must be a string.');
    }
    out.category = params.category.trim();
  }
  return out;
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createAnalysisPersistence(db: DbClient): AnalysisPersistence {
  return {
    async create(input: CreateAnalysisInput): Promise<PersistedAnalysis> {
      const he = input.historicalEngagement;
      const creatorFollowerCount = toSafeInt(
        input.creatorFollowerCount,
        MAX_CREATOR_FOLLOWER_COUNT,
        'creatorFollowerCount'
      );
      const historicalViews = toStoredBigInt(he?.views, 'historicalEngagement.views');
      const historicalLikes = toStoredBigInt(he?.likes, 'historicalEngagement.likes');
      const historicalComments = toStoredBigInt(he?.comments, 'historicalEngagement.comments');
      const historicalShares = toStoredBigInt(he?.shares, 'historicalEngagement.shares');

      try {
        const row = await db.analysis.create({
          data: {
            title: input.title,
            description: input.description,
            platform: input.platform,
            category: input.category,
            targetAudience: input.targetAudience,
            hashtags: input.hashtags,
            ...(creatorFollowerCount !== undefined && {
              creatorFollowerCount,
            }),
            ...(historicalViews !== undefined && { historicalViews }),
            ...(historicalLikes !== undefined && { historicalLikes }),
            ...(historicalComments !== undefined && { historicalComments }),
            ...(historicalShares !== undefined && { historicalShares }),
            overallScore: input.overallScore,
            potentialLevel: input.potentialLevel,
            factorScores: input.factorScores as unknown as Prisma.InputJsonObject,
            strengths: input.strengths,
            weaknesses: input.weaknesses,
            improvements: input.improvements,
            alternativeHooks: input.alternativeHooks,
            contentVariations: input.contentVariations,
            platformSuggestions: input.platformSuggestions,
            isPrototype: input.isPrototype,
            historicalDataUsed: input.historicalDataUsed,
            // userId intentionally omitted — no authentication in Phase 4.
          },
        });
        return toPersisted(row as unknown as Row);
      } catch (err) {
        throw wrapDbError(err, 'create');
      }
    },

    async getById(id: string): Promise<PersistedAnalysis | null> {
      validateId(id);
      try {
        const row = await db.analysis.findUnique({ where: { id } });
        return row ? toPersisted(row as unknown as Row) : null;
      } catch (err) {
        throw wrapDbError(err, 'getById');
      }
    },

    async list(params: ListAnalysesParams): Promise<ListAnalysesResult> {
      const p = normalizeListParams(params);

      const where: Prisma.AnalysisWhereInput = {};
      if (p.platform) where.platform = p.platform;
      if (p.category) where.category = p.category;
      if (p.search) {
        where.OR = [
          { title: { contains: p.search, mode: 'insensitive' } },
          { description: { contains: p.search, mode: 'insensitive' } },
        ];
      }

      const orderBy: Prisma.AnalysisOrderByWithRelationInput = {
        [p.sortBy]: p.sortOrder,
      };
      const skip = (p.page - 1) * p.pageSize;

      try {
        // Single transaction keeps total + page consistent under concurrent
        // writes. The positional results are narrowed here (the boundary of
        // the untyped DB surface): count -> number, findMany -> rows.
        const [total, rows] = (await db.$transaction([
          db.analysis.count({ where }),
          db.analysis.findMany({
            where,
            orderBy,
            skip,
            take: p.pageSize,
          }),
        ])) as [number, Row[]];

        return {
          items: rows.map(toPersisted),
          total,
          page: p.page,
          pageSize: p.pageSize,
          totalPages: total === 0 ? 0 : Math.ceil(total / p.pageSize),
        };
      } catch (err) {
        throw wrapDbError(err, 'list');
      }
    },

    async delete(id: string): Promise<boolean> {
      validateId(id);
      try {
        await db.analysis.delete({ where: { id } });
        return true;
      } catch (err) {
        // Prisma throws P2025 (record not found) on delete of a missing row.
        if (isPrismaNotFound(err)) return false;
        throw wrapDbError(err, 'delete');
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Error classification
// ---------------------------------------------------------------------------

function isPrismaNotFound(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: string }).code === 'P2025'
  );
}

function wrapDbError(err: unknown, op: string): PersistenceError {
  if (err instanceof PersistenceError) return err;
  // Never leak SQL, credentials, or stack traces — the message is generic and
  // the original error should be logged by the caller (route layer) if needed.
  return new PersistenceError(
    'DATABASE_ERROR',
    `A database error occurred while ${op} analyses.`
  );
}
