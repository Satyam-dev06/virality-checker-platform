// Demonstration and Prototype Notice
// ----------------------------------
// This application currently uses heuristic/demo scoring.
// ML model results are not yet available.
// All scores shown are prototype estimates, not trained predictions.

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
  historicalEngagement?: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
  };
}

/**
 * Factor scores from the heuristic analyzer. Each value is in 0–100.
 *
 * These are component scores, not final predictions.
 */
export interface ScoreFactors {
  hookStrength: number;
  audienceRelevance: number;
  novelty: number;
  shareability: number;
  emotionalAppeal: number;
  trendAlignment: number;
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
  potentialLevel: 'low' | 'medium' | 'high';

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
  historicalEngagement?: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
  };

  isPrototype: boolean;
}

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

export type ContentPlatform =
  | 'instagram-reels'
  | 'youtube-shorts'
  | 'linkedin'
  | 'x';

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

export const PLATFORMS: { value: ContentPlatform; label: string; icon: string }[] = [
  { value: 'instagram-reels', label: 'Instagram Reels', icon: 'instagram' },
  { value: 'youtube-shorts', label: 'YouTube Shorts', icon: 'youtube' },
  { value: 'linkedin', label: 'LinkedIn', icon: 'linkedin' },
  { value: 'x', label: 'X (Twitter)', icon: 'x' },
];

export const CONTENT_CATEGORIES = [
  'Educational',
  'Entertaining',
  'Inspirational',
  'Productivity',
  'Tech & Innovation',
  'Business & Finance',
  'Health & Wellness',
  'Lifestyle',
  'Entertainment',
  'News & Current Events',
  'How-to & Tutorials',
  'Behind the Scenes',
  'Other',
];

export const TARGET_AUDIENCES = [
  'Gen Z (18-24)',
  'Millennials (25-34)',
  'Gen X (35-44)',
  'Baby Boomers (45+)',
  'Professionals',
  'Entrepreneurs',
  'Students',
  'Creators & Influencers',
  'Tech Enthusiasts',
  'General Audience',
];
