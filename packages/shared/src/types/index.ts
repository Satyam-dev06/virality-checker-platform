/**
 * Shared core domain types for the Virality Checker platform.
 *
 * UI-only and demo-module types remain in `frontend/src/types/index.ts`.
 * All scores represented here are heuristic prototype estimates, not predictions
 * from a trained ML model.
 */

import type { SUPPORTED_PLATFORMS } from '../constants';

export type ContentPlatform = (typeof SUPPORTED_PLATFORMS)[number];

export type PotentialLevel = 'low' | 'medium' | 'high';

export interface HistoricalEngagement {
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
}

/**
 * Scoring input — the normalized data passed into the heuristic scoring engine.
 *
 * Historical engagement data is optional. When present, it is used as a signal
 * in the shareability factor; when absent, the limitation is documented in the result.
 */
export interface ScoringInput {
  title: string;
  description: string;
  platform: ContentPlatform;
  category: string;
  targetAudience: string;
  creatorFollowerCount?: number;
  hashtags?: string[];
  /**
   * Optional historical engagement data.
   * When provided, these values are used to adjust the shareability factor.
   * When absent, the result will note that historical performance data is missing.
   */
  historicalEngagement?: HistoricalEngagement;
}

/** The six component factor scores (0–100 each). */
export interface FactorScores {
  hookStrength: number;
  audienceRelevance: number;
  novelty: number;
  shareability: number;
  emotionalAppeal: number;
  trendAlignment: number;
}

/**
 * Factor scores from the heuristic analyzer. Each value is in 0–100.
 *
 * These are component scores, not final predictions.
 */
export interface ScoreFactors extends FactorScores {
  /** Overall weighted score (0–100). */
  overallScore: number;
}

/**
 * Documented weights used to compute the overall score from the six factors.
 *
 * The weights sum to 1.0 so the overall score is a weighted average.
 * Weights are illustrative and are NOT empirically validated.
 */
export interface ScoringWeights {
  hookStrength: number;
  audienceRelevance: number;
  novelty: number;
  shareability: number;
  emotionalAppeal: number;
  trendAlignment: number;
}

export interface AnalysisResult {
  id: string;
  title: string;
  description: string;
  platform: ContentPlatform;
  category: string;
  targetAudience: string;
  hashtags: string[] | string;
  creatorFollowerCount?: number;
  createdAt: string;

  // Overall assessment
  viralityScore: number; // 0-100
  potentialLevel: PotentialLevel;

  // Component scores
  hookStrength: number;
  audienceRelevance: number;
  novelty: number;
  shareability: number;
  emotionalAppeal: number;
  trendAlignment: number;

  // Qualitative assessments
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  alternativeHooks: string[];
  contentVariations: string[];

  // Platform-specific suggestions (derived from the content and scores)
  platformSuggestions: string[];

  // Whether historical engagement data was used in the scoring
  historicalDataUsed: boolean;
  historicalEngagement?: HistoricalEngagement;

  isPrototype: boolean;
}
