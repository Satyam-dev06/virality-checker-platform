/**
 * Public API surface for `@virality/shared`.
 *
 * All consumers outside `packages/shared` should import exclusively from this
 * entrypoint so internal module structure remains encapsulated.
 */

export {
  SUPPORTED_PLATFORMS,
  PLATFORMS,
  SUPPORTED_CATEGORIES,
  CONTENT_CATEGORIES,
  SUPPORTED_TARGET_AUDIENCES,
  TARGET_AUDIENCES,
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
  type PlatformOption,
} from './constants';

export type {
  ContentPlatform,
  PotentialLevel,
  HistoricalEngagement,
  ScoringInput,
  FactorScores,
  ScoreFactors,
  ScoringWeights,
  AnalysisResult,
} from './types';

export {
  validateAnalysisInput,
  parseOptionalInt,
  type ValidationResult,
  type AnalysisValidationInput,
} from './validation';

export {
  DEFAULT_WEIGHTS,
  analyzeContent,
  buildAnalysisResult,
} from './scoring';
