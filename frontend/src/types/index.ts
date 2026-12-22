// Demonstration and Prototype Notice
// ----------------------------------
// This application currently uses heuristic/demo scoring.
// ML model results are not yet available.
// All scores shown are prototype estimates, not trained predictions.

// Shared domain types & constants (single source of truth in @virality/shared)
import type { AnalysisResult, ContentPlatform } from '@virality/shared';

export {
  PLATFORMS,
  CONTENT_CATEGORIES,
  TARGET_AUDIENCES,
  SUPPORTED_PLATFORMS,
  SUPPORTED_CATEGORIES,
  SUPPORTED_TARGET_AUDIENCES,
  type PlatformOption,
  type ScoringInput,
  type ScoreFactors,
  type FactorScores,
  type ScoringWeights,
  type AnalysisResult,
  type ContentPlatform,
  type PotentialLevel,
  type HistoricalEngagement,
} from '@virality/shared';

// ---------------------------------------------------------------------------
// Frontend-only UI / demo module types
// ---------------------------------------------------------------------------

export interface ContentAnalysisInput {
  title: string;
  description: string;
  platform: ContentPlatform;
  category: string;
  targetAudience: string;
  hashtags: string;
  creatorFollowerCount: string;
  historicalEngagement: string;
}

export interface ContentIdea {
  id: string;
  title: string;
  hook: string;
  format: string;
  targetAudience: string;
  reason: string;
  callToAction: string;
  estimatedScore: number;
}

export interface TrendTopic {
  id: string;
  name: string;
  category: string;
  growthRate: number;
  audienceRelevance: number;
  competition: 'low' | 'medium' | 'high';
  relatedContentIdeas: string[];
  opportunities: string[];
  isMockData: boolean;
}

export interface StartupAnalysis {
  id: string;
  startupName: string;
  problemStatement: string;
  productDescription: string;
  targetMarket: string;
  usp: string;
  businessCategory: string;
  createdAt: string;

  problemClarity: number;
  targetAudienceScore: number;
  differentiation: number;
  socialSharingPotential: number;
  contentMarketingOpportunities: number;

  strengths: string[];
  weaknesses: string[];
  risks: string[];
  launchStrategies: string[];
}

export interface AnalysisSummary {
  totalAnalyses: number;
  averageScore: number;
  highPotentialCount: number;
  platformBreakdown: {
    platform: ContentPlatform;
    count: number;
    averageScore: number;
  }[];
  recentAnalyses: AnalysisResult[];
  trendingTopics: TrendTopic[];
}
