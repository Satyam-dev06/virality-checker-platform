/**
 * Analysis service.
 *
 * Thin orchestration layer around the SHARED scoring engine
 * (`frontend/src/lib/scoring.ts`, re-exported via `src/shared/scoring.ts`).
 * The algorithm is not duplicated here — this service only adapts the
 * validated API input to the engine's input shape and formats the response.
 */

import {
  analyzeContent,
  buildAnalysisResult,
  type ScoringInput,
  type ContentPlatform,
} from '../shared/scoring';
import type { AnalyzeBody } from '../schemas/analysis.schema';
import { loadConfig, type AppConfig } from '../config';
import type {
  AnalysisPersistence,
  CreateAnalysisInput,
  FactorScores,
} from './analysis-persistence.service';

// Parse config once at module load, not per request. `loadConfig()` validates
// env vars and throws on invalid values; doing that per-request would turn a
// misconfiguration into a 500 on every call instead of a fail-fast startup.
const config: AppConfig = loadConfig();

/** Clear, user-facing notice attached to every analysis response. */
export const PROTOTYPE_NOTICE =
  'This result is a heuristic prototype estimate, not a prediction from a trained machine-learning model. ' +
  'Scores are derived from transparent, hand-tuned rules and are not empirically validated.';

export interface AnalysisServiceResult {
  analysis: {
    id: string;
    title: string;
    description: string;
    platform: ContentPlatform;
    category: string;
    targetAudience: string;
    hashtags: string[];
    creatorFollowerCount?: number;
    createdAt: string;

    viralityScore: number;
    potentialLevel: 'low' | 'medium' | 'high';

    hookStrength: number;
    audienceRelevance: number;
    novelty: number;
    shareability: number;
    emotionalAppeal: number;
    trendAlignment: number;

    strengths: string[];
    weaknesses: string[];
    improvements: string[];
    alternativeHooks: string[];
    contentVariations: string[];
    platformSuggestions: string[];

    historicalDataUsed: boolean;
    historicalEngagement?: {
      views?: number;
      likes?: number;
      comments?: number;
      shares?: number;
    };
    isPrototype: true;
  };
  meta: {
    apiVersion: string;
    notice: typeof PROTOTYPE_NOTICE;
    generatedAt: string;
  };
}

export interface AnalysisService {
  analyze(input: AnalyzeBody): Promise<AnalysisServiceResult>;
}

/** Number of alternative hooks the API returns (the engine produces more). */
const ALTERNATIVE_HOOK_COUNT = 3;

/** Normalize the accepted hashtag shapes into a single comma-separated string. */
function normalizeHashtags(hashtags: AnalyzeBody['hashtags']): string {
  if (!hashtags) return '';
  if (Array.isArray(hashtags)) return hashtags.join(', ');
  return hashtags;
}

/** Return a normalized historicalEngagement object, or undefined if empty. */
function normalizeHistoricalEngagement(
  he: AnalyzeBody['historicalEngagement']
): AnalysisServiceResult['analysis']['historicalEngagement'] {
  if (!he) return undefined;
  const cleaned = {
    ...(he.views !== undefined && { views: he.views }),
    ...(he.likes !== undefined && { likes: he.likes }),
    ...(he.comments !== undefined && { comments: he.comments }),
    ...(he.shares !== undefined && { shares: he.shares }),
  };
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export function createAnalysisService(
  persistence?: AnalysisPersistence
): AnalysisService {
  return {
    async analyze(input: AnalyzeBody): Promise<AnalysisServiceResult> {
      const hashtagString = normalizeHashtags(input.hashtags);
      const hashtagList = hashtagString
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean);

      const historicalEngagement = normalizeHistoricalEngagement(input.historicalEngagement);
      // The engine only consumes historical data when views > 0; mirror that
      // so `historicalDataUsed` is truthful.
      const views = historicalEngagement?.views ?? 0;
      const historicalDataUsed = views > 0;

      const scoringInput: ScoringInput = {
        title: input.title,
        description: input.description,
        // Schema-validated against SUPPORTED_PLATFORMS, which mirrors ContentPlatform.
        platform: input.platform as ContentPlatform,
        category: input.category,
        targetAudience: input.targetAudience,
        creatorFollowerCount: input.creatorFollowerCount,
        hashtags: hashtagList,
        historicalEngagement: input.historicalEngagement,
      };

      const factors = analyzeContent(scoringInput);

      const result = buildAnalysisResult(
        {
          title: input.title,
          description: input.description,
          platform: input.platform as ContentPlatform,
          category: input.category,
          targetAudience: input.targetAudience,
          hashtags: hashtagString,
          creatorFollowerCount: input.creatorFollowerCount,
        },
        factors,
        historicalDataUsed
      );

      const factorScores: FactorScores = {
        hookStrength: result.hookStrength,
        audienceRelevance: result.audienceRelevance,
        novelty: result.novelty,
        shareability: result.shareability,
        emotionalAppeal: result.emotionalAppeal,
        trendAlignment: result.trendAlignment,
      };

      // Persist the completed analysis when a persistence layer is wired in.
      // The id/createdAt come back from the DB so history reflects stored rows.
      let id = result.id;
      let createdAt = result.createdAt;
      let savedHistorical = historicalEngagement;
      if (persistence) {
        const createInput: CreateAnalysisInput = {
          title: result.title,
          description: result.description,
          platform: result.platform,
          category: result.category,
          targetAudience: result.targetAudience,
          hashtags: hashtagList,
          ...(result.creatorFollowerCount !== undefined && {
            creatorFollowerCount: result.creatorFollowerCount,
          }),
          ...(historicalEngagement && {
            historicalEngagement,
          }),
          overallScore: result.viralityScore,
          potentialLevel: result.potentialLevel,
          factorScores,
          strengths: result.strengths,
          weaknesses: result.weaknesses,
          improvements: result.improvements,
          alternativeHooks: result.alternativeHooks.slice(0, ALTERNATIVE_HOOK_COUNT),
          contentVariations: result.contentVariations,
          platformSuggestions: result.platformSuggestions,
          isPrototype: true,
          historicalDataUsed,
        };
        const saved = await persistence.create(createInput);
        id = saved.id;
        createdAt = saved.createdAt;
        savedHistorical = saved.historicalEngagement;
      }

      return {
        analysis: {
          id,
          title: result.title,
          description: result.description,
          platform: result.platform,
          category: result.category,
          targetAudience: result.targetAudience,
          hashtags: hashtagList,
          creatorFollowerCount: result.creatorFollowerCount,
          createdAt,

          viralityScore: result.viralityScore,
          potentialLevel: result.potentialLevel,

          hookStrength: result.hookStrength,
          audienceRelevance: result.audienceRelevance,
          novelty: result.novelty,
          shareability: result.shareability,
          emotionalAppeal: result.emotionalAppeal,
          trendAlignment: result.trendAlignment,

          strengths: result.strengths,
          weaknesses: result.weaknesses,
          improvements: result.improvements,
          alternativeHooks: result.alternativeHooks.slice(0, ALTERNATIVE_HOOK_COUNT),
          contentVariations: result.contentVariations,
          platformSuggestions: result.platformSuggestions,

          historicalDataUsed: result.historicalDataUsed,
          ...(savedHistorical && { historicalEngagement: savedHistorical }),
          isPrototype: true,
        },
        meta: {
          apiVersion: config.apiVersion,
          notice: PROTOTYPE_NOTICE,
          generatedAt: new Date().toISOString(),
        },
      };
    },
  };
}
