/**
 * TypeBox schemas for the analysis API.
 *
 * These double as TypeScript types (via `Static<>`) and as runtime JSON-schema
 * validation for Fastify, so requests are validated on the server for:
 * required fields, string lengths, supported platforms/categories, and
 * numeric bounds.
 */

import { Type, type Static } from '@sinclair/typebox';
import {
  SUPPORTED_PLATFORMS,
  SUPPORTED_CATEGORIES,
  MAX_HISTORICAL_ENGAGEMENT_METRIC,
  MAX_CREATOR_FOLLOWER_COUNT,
  TITLE_MIN_LENGTH,
  TITLE_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  DESCRIPTION_MAX_LENGTH,
  TARGET_AUDIENCE_MIN_LENGTH,
  TARGET_AUDIENCE_MAX_LENGTH,
  HASHTAGS_MAX_LENGTH,
  HASHTAGS_MAX_ITEMS,
  HASHTAG_ITEM_MAX_LENGTH,
  type ContentPlatform,
} from '@virality/shared';

// ---------------------------------------------------------------------------
// Reference data (imported from @virality/shared)
// ---------------------------------------------------------------------------

export {
  SUPPORTED_PLATFORMS,
  SUPPORTED_CATEGORIES,
  MAX_HISTORICAL_ENGAGEMENT_METRIC,
  MAX_CREATOR_FOLLOWER_COUNT,
};

/** Type-level union of the supported platform slugs. */
export type PlatformValue = ContentPlatform;

// ---------------------------------------------------------------------------
// Request schemas
// ---------------------------------------------------------------------------

export const PlatformSchema = Type.String({
  enum: [...SUPPORTED_PLATFORMS],
  description: 'Target content platform.',
});

export const HistoricalEngagementSchema = Type.Object(
  {
    views: Type.Optional(Type.Integer({ minimum: 0, maximum: MAX_HISTORICAL_ENGAGEMENT_METRIC })),
    likes: Type.Optional(Type.Integer({ minimum: 0, maximum: MAX_HISTORICAL_ENGAGEMENT_METRIC })),
    comments: Type.Optional(Type.Integer({ minimum: 0, maximum: MAX_HISTORICAL_ENGAGEMENT_METRIC })),
    shares: Type.Optional(Type.Integer({ minimum: 0, maximum: MAX_HISTORICAL_ENGAGEMENT_METRIC })),
  },
  { additionalProperties: false, description: 'Optional historical engagement data for the creator.' }
);

export const AnalyzeBodySchema = Type.Object(
  {
    title: Type.String({
      minLength: TITLE_MIN_LENGTH,
      maxLength: TITLE_MAX_LENGTH,
      description: 'Content title or idea.',
    }),
    description: Type.String({
      minLength: DESCRIPTION_MIN_LENGTH,
      maxLength: DESCRIPTION_MAX_LENGTH,
      description: 'Content description or script.',
    }),
    platform: PlatformSchema,
    category: Type.String({
      enum: [...SUPPORTED_CATEGORIES],
      description: 'Content category.',
    }),
    targetAudience: Type.String({
      minLength: TARGET_AUDIENCE_MIN_LENGTH,
      maxLength: TARGET_AUDIENCE_MAX_LENGTH,
      description: 'Target audience.',
    }),
    hashtags: Type.Optional(
      Type.Union(
        [
          Type.String({ maxLength: HASHTAGS_MAX_LENGTH }),
          Type.Array(Type.String({ minLength: 1, maxLength: HASHTAG_ITEM_MAX_LENGTH }), {
            maxItems: HASHTAGS_MAX_ITEMS,
          }),
        ],
        { description: 'Optional hashtags, as a comma-separated string or an array.' }
      )
    ),
    creatorFollowerCount: Type.Optional(
      Type.Integer({ minimum: 0, maximum: MAX_CREATOR_FOLLOWER_COUNT, description: 'Optional follower count.' })
    ),
    historicalEngagement: Type.Optional(HistoricalEngagementSchema),
  },
  { additionalProperties: false }
);

export type AnalyzeBody = Static<typeof AnalyzeBodySchema>;

// ---------------------------------------------------------------------------
// Response schemas
// ---------------------------------------------------------------------------

export const ApiMetaSchema = Type.Object({
  apiVersion: Type.String(),
});

export const ErrorEnvelopeSchema = Type.Object({
  success: Type.Boolean(),
  error: Type.Object({
    code: Type.String(),
    message: Type.String(),
    details: Type.Optional(
      Type.Array(Type.Object({ field: Type.String(), message: Type.String() }))
    ),
  }),
  meta: ApiMetaSchema,
});

export const HealthDataSchema = Type.Object({
  status: Type.String({ enum: ['ok', 'degraded'] }),
  apiVersion: Type.String(),
  uptimeSeconds: Type.Number(),
  timestamp: Type.String(),
  database: Type.String({ enum: ['up', 'down', 'unknown'] }),
});

export const HealthResponseSchema = Type.Object({
  success: Type.Boolean(),
  data: HealthDataSchema,
});

export const IdParamSchema = Type.Object({
  id: Type.String({ description: 'UUID of the analysis record.' }),
});

/**
 * Query schema for GET /api/analyses. All fields optional; the persistence
 * layer applies defaults and validates ranges.
 */
export const ListAnalysesQuerySchema = Type.Object({
  page: Type.Optional(Type.Integer({ minimum: 1 })),
  pageSize: Type.Optional(Type.Integer({ minimum: 1, maximum: 100 })),
  search: Type.Optional(Type.String({ maxLength: 200 })),
  platform: Type.Optional(PlatformSchema),
  category: Type.Optional(Type.String({ enum: [...SUPPORTED_CATEGORIES] })),
  sortBy: Type.Optional(
    Type.Union([Type.Literal('createdAt'), Type.Literal('overallScore')])
  ),
  sortOrder: Type.Optional(Type.Union([Type.Literal('asc'), Type.Literal('desc')])),
});

export const AnalysisResultSchema = Type.Object({
  id: Type.String(),
  title: Type.String(),
  description: Type.String(),
  platform: PlatformSchema,
  category: Type.String(),
  targetAudience: Type.String(),
  hashtags: Type.Array(Type.String()),
  creatorFollowerCount: Type.Optional(Type.Number()),
  createdAt: Type.String(),

  viralityScore: Type.Number(),
  potentialLevel: Type.String({ enum: ['low', 'medium', 'high'] }),

  hookStrength: Type.Number(),
  audienceRelevance: Type.Number(),
  novelty: Type.Number(),
  shareability: Type.Number(),
  emotionalAppeal: Type.Number(),
  trendAlignment: Type.Number(),

  strengths: Type.Array(Type.String()),
  weaknesses: Type.Array(Type.String()),
  improvements: Type.Array(Type.String()),
  alternativeHooks: Type.Array(Type.String()),
  contentVariations: Type.Array(Type.String()),
  platformSuggestions: Type.Array(Type.String()),

  historicalDataUsed: Type.Boolean(),
  historicalEngagement: Type.Optional(HistoricalEngagementSchema),
  isPrototype: Type.Boolean(),
});

export const AnalyzeMetaSchema = Type.Object({
  apiVersion: Type.String(),
  notice: Type.String(),
  generatedAt: Type.String(),
});

export const ListAnalysesDataSchema = Type.Object({
  items: Type.Array(AnalysisResultSchema),
  total: Type.Integer(),
  page: Type.Integer(),
  pageSize: Type.Integer(),
  totalPages: Type.Integer(),
});

export const ListAnalysesResponseSchema = Type.Object({
  success: Type.Boolean(),
  data: ListAnalysesDataSchema,
  meta: ApiMetaSchema,
});

export const AnalysisRecordResponseSchema = Type.Object({
  success: Type.Boolean(),
  data: AnalysisResultSchema,
  meta: ApiMetaSchema,
});

export const DeleteResponseSchema = Type.Object({
  success: Type.Boolean(),
  data: Type.Object({ id: Type.String(), deleted: Type.Boolean() }),
  meta: ApiMetaSchema,
});

/**
 * Success envelope mirrors the error envelope shape:
 * `{ success: true, data, meta }` vs `{ success: false, error, meta }`.
 */
export const AnalyzeResponseSchema = Type.Object({
  success: Type.Boolean(),
  data: AnalysisResultSchema,
  meta: AnalyzeMetaSchema,
});

export type HealthResponse = Static<typeof HealthResponseSchema>;
export type AnalyzeResponse = Static<typeof AnalyzeResponseSchema>;
export type ErrorEnvelope = Static<typeof ErrorEnvelopeSchema>;
export type ListAnalysesQuery = Static<typeof ListAnalysesQuerySchema>;
export type IdParam = Static<typeof IdParamSchema>;
