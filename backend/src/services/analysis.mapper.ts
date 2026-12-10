/**
 * Shared mapping from a persisted analysis record to the API's analysis
 * response shape. Used by the list, get, and (for consistency) analyze paths
 * so every endpoint returns an identical analysis object.
 */

import type { PersistedAnalysis } from './analysis-persistence.service';

export function persistedToApiAnalysis(record: PersistedAnalysis) {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    platform: record.platform,
    category: record.category,
    targetAudience: record.targetAudience,
    hashtags: record.hashtags,
    ...(record.creatorFollowerCount !== undefined && {
      creatorFollowerCount: record.creatorFollowerCount,
    }),
    createdAt: record.createdAt,

    viralityScore: record.overallScore,
    potentialLevel: record.potentialLevel,

    hookStrength: record.factorScores.hookStrength,
    audienceRelevance: record.factorScores.audienceRelevance,
    novelty: record.factorScores.novelty,
    shareability: record.factorScores.shareability,
    emotionalAppeal: record.factorScores.emotionalAppeal,
    trendAlignment: record.factorScores.trendAlignment,

    strengths: record.strengths,
    weaknesses: record.weaknesses,
    improvements: record.improvements,
    alternativeHooks: record.alternativeHooks,
    contentVariations: record.contentVariations,
    platformSuggestions: record.platformSuggestions,

    historicalDataUsed: record.historicalDataUsed,
    ...(record.historicalEngagement !== undefined && {
      historicalEngagement: record.historicalEngagement,
    }),
    isPrototype: record.isPrototype,
  };
}
