/**
 * Content Virality Scoring Engine
 *
 * A transparent, reusable heuristic analyzer for social-media content ideas.
 *
 * IMPORTANT:
 * - Scores are PROTOTYPE heuristic estimates, not predictions from a trained ML model.
 * - These weights and rules are illustrative and are NOT empirically validated.
 * - Scores do not represent a probability of going viral.
 * - Missing historical engagement data is a documented limitation.
 */

import {
  ContentPlatform,
  AnalysisResult,
  ScoreFactors,
  ScoringWeights,
  ScoringInput,
} from '../types';

// ---------------------------------------------------------------------------
// Default scoring weights (documented for transparency)
// ---------------------------------------------------------------------------

export const DEFAULT_WEIGHTS: ScoringWeights = {
  hookStrength: 0.25,
  audienceRelevance: 0.20,
  novelty: 0.15,
  shareability: 0.20,
  emotionalAppeal: 0.10,
  trendAlignment: 0.10,
};

// Sum of weights must equal 1.0 for a weighted average
const WEIGHT_SUM = Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0);
if (Math.abs(WEIGHT_SUM - 1) > 0.0001) {
  throw new Error(`Scoring weights must sum to 1.0, got ${WEIGHT_SUM}`);
}

// ---------------------------------------------------------------------------
// Platform-specific adjustments (heuristic only)
// ---------------------------------------------------------------------------

type FactorAdjustment = Partial<Record<keyof ScoreFactors, number>>;

const PLATFORM_ADJUSTMENTS: Partial<Record<ContentPlatform, FactorAdjustment>> = {
  'instagram-reels': {
    hookStrength: 1.05,
    shareability: 1.10,
    emotionalAppeal: 1.05,
    trendAlignment: 1.10,
  },
  'youtube-shorts': {
    hookStrength: 1.08,
    audienceRelevance: 1.05,
    novelty: 1.05,
    shareability: 1.05,
  },
  linkedin: {
    audienceRelevance: 1.10,
    shareability: 1.05,
    emotionalAppeal: 0.95,
    trendAlignment: 0.95,
  },
  x: {
    hookStrength: 1.10,
    shareability: 1.15,
    novelty: 1.10,
    trendAlignment: 1.10,
  },
};

// ---------------------------------------------------------------------------
// Category-based baseline adjustments (heuristic only)
// ---------------------------------------------------------------------------

const CATEGORY_ADJUSTMENTS: Partial<Record<string, FactorAdjustment>> = {
  'Educational': {
    audienceRelevance: 1.10,
    shareability: 1.05,
  },
  'Entertaining': {
    emotionalAppeal: 1.15,
    shareability: 1.15,
    hookStrength: 1.10,
  },
  'Inspirational': {
    emotionalAppeal: 1.20,
    shareability: 1.10,
  },
  'Productivity': {
    audienceRelevance: 1.08,
    shareability: 1.05,
  },
  'Tech & Innovation': {
    novelty: 1.15,
    audienceRelevance: 1.05,
  },
  'Business & Finance': {
    audienceRelevance: 1.10,
    shareability: 1.05,
  },
  'Health & Wellness': {
    emotionalAppeal: 1.10,
    audienceRelevance: 1.05,
  },
  'Lifestyle': {
    emotionalAppeal: 1.05,
    shareability: 1.05,
  },
  'Entertainment': {
    emotionalAppeal: 1.10,
    shareability: 1.10,
    hookStrength: 1.05,
  },
  'News & Current Events': {
    trendAlignment: 1.20,
    hookStrength: 1.10,
  },
  'How-to & Tutorials': {
    audienceRelevance: 1.15,
    shareability: 1.10,
  },
  'Behind the Scenes': {
    novelty: 1.10,
    emotionalAppeal: 1.05,
  },
  Other: {},
};

// ---------------------------------------------------------------------------
// Text analysis helpers
// ---------------------------------------------------------------------------

/** Count words in a string (basic whitespace split). */
function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Count sentences (basic split on sentence-ending punctuation). */
function sentenceCount(text: string): number {
  return text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length;
}

/** Estimate readability: average words per sentence. */
function avgWordsPerSentence(text: string): number {
  const sentences = sentenceCount(text);
  if (sentences === 0) return 0;
  return wordCount(text) / sentences;
}

/** Count question marks — question hooks can be effective. */
function questionCount(text: string): number {
  return (text.match(/\?/g) || []).length;
}

/** Count exclamation marks. */
function exclamationCount(text: string): number {
  return (text.match(/!/g) || []).length;
}

/** Check for power words that tend to drive engagement (heuristic list). */
const POWER_WORDS = new Set([
  'you',
  'your',
  'secret',
  'truth',
  'proven',
  'mistake',
  'never',
  'always',
  'easy',
  'fast',
  'simple',
  'hack',
  'tip',
  'trick',
  'revealed',
  'shocking',
  'surprising',
  'don\'t',
  'stop',
  'start',
  'why',
  'how',
  'what',
  'when',
  'this',
  'these',
  'new',
  'best',
  'worst',
  'incredible',
  'unbelievable',
  'must',
  'critical',
  'essential',
  'important',
]);

function powerWordRatio(text: string): number {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 0;
  const count = words.filter((w) => POWER_WORDS.has(w)).length;
  return count / words.length;
}

/** Check for numeric specifics (numbers often increase perceived credibility). */
function numericSpecificity(text: string): number {
  const numbers = text.match(/\d+/g);
  if (!numbers || numbers.length === 0) return 0;
  return Math.min(numbers.length / Math.max(wordCount(text), 1) * 10, 1);
}

// ---------------------------------------------------------------------------
// Factor scorers
// Each returns a value in 0–100.
// ---------------------------------------------------------------------------

function scoreHookStrength(input: ScoringInput, text: string): number {
  const words = wordCount(text);
  const questions = questionCount(text);
  const exclamations = exclamationCount(text);
  const pwRatio = powerWordRatio(text);
  const numericSpec = numericSpecificity(text);

  let base = 50;

  // Shorter, punchier descriptions tend to score higher in this prototype
  if (words > 0 && words <= 80) {
    base += 15;
  } else if (words > 80 && words <= 200) {
    base += 8;
  } else if (words > 200) {
    base -= 5;
  }

  if (questions > 0) base += 8;

  if (exclamations > 0 && exclamations <= 2) base += 4;

  if (pwRatio > 0.08) base += 10;
  else if (pwRatio > 0.05) base += 5;

  if (numericSpec > 0.02) base += 10;
  else if (numericSpec > 0.01) base += 5;

  const titleWords = wordCount(input.title);
  if (titleWords >= 4 && titleWords <= 12) base += 10;
  else if (titleWords < 4) base += 4;
  else if (titleWords > 15) base -= 3;

  return clamp(base, 0, 100);
}

function scoreAudienceRelevance(input: ScoringInput): number {
  let base = 55;

  const audience = input.targetAudience.toLowerCase();
  const category = input.category.toLowerCase();

  if (
    audience.includes('professional') ||
    audience.includes('entrepreneur')
  ) {
    if (
      category.includes('business') ||
      category.includes('productivity') ||
      category.includes('tech')
    ) {
      base += 15;
    } else {
      base += 5;
    }
  }

  if (audience.includes('gen z') || audience.includes('millennial')) {
    if (
      category.includes('entertainment') ||
      category.includes('lifestyle') ||
      category.includes('entertaining')
    ) {
      base += 12;
    } else {
      base += 5;
    }
  }

  const words = wordCount(input.description);
  if (words > 100) base += 5;

  if (input.creatorFollowerCount && input.creatorFollowerCount > 1000) {
    base += 5;
  }

  return clamp(base, 0, 100);
}

function scoreNovelty(input: ScoringInput, text: string): number {
  let base = 50;

  const words = wordCount(text);
  const pwRatio = powerWordRatio(text);
  const questions = questionCount(text);

  if (pwRatio > 0.06) base += 8;

  if (questions > 0) base += 6;

  if (words > 150 && words <= 400) base += 6;
  else if (words > 400) base += 3;

  const lower = text.toLowerCase();
  if (
    lower.includes('what if') ||
    lower.includes('nobody talks') ||
    lower.includes('the truth about') ||
    lower.includes('stop doing') ||
    lower.includes('instead of')
  ) {
    base += 10;
  }

  if (input.category.toLowerCase().includes('tech') && words > 100) {
    base += 5;
  }

  return clamp(base, 0, 100);
}

function scoreShareability(
  input: ScoringInput,
  text: string,
  historicalEngagement?: { views?: number; likes?: number; comments?: number; shares?: number }
): number {
  let base = 50;

  const words = wordCount(text);
  const pwRatio = powerWordRatio(text);
  const avgSentenceLength = avgWordsPerSentence(text);

  const lower = text.toLowerCase();
  if (
    /(\d+\.|\d+ \/ \d+|steps?|ways?|tips|habits|rules|lessons)/i.test(text)
  ) {
    base += 12;
  }

  if (pwRatio > 0.06) base += 8;

  if (words > 50 && words <= 250) base += 6;
  if (avgSentenceLength > 8 && avgSentenceLength <= 20) base += 4;

  const questions = questionCount(text);
  if (questions > 0) base += 5;

  if (historicalEngagement && historicalEngagement.views && historicalEngagement.views > 0) {
    const views = historicalEngagement.views;
    const likes = historicalEngagement.likes || 0;
    const comments = historicalEngagement.comments || 0;
    const shares = historicalEngagement.shares || 0;

    const totalEngagement = likes + comments + shares;
    const engagementRate = totalEngagement / views;

    if (engagementRate > 0.15) base += 20;
    else if (engagementRate > 0.08) base += 12;
    else if (engagementRate > 0.03) base += 6;
    else base -= 5;
  } else {
    base -= 5;
  }

  if (
    /inspiring|motivating|beautiful|love|hope|wonderful|amazing/i.test(text)
  ) {
    base += 5;
  }

  return clamp(base, 0, 100);
}

function scoreEmotionalAppeal(input: ScoringInput, text: string): number {
  let base = 50;

  const lower = text.toLowerCase();

  const positiveCues = [
    'love',
    'amazing',
    'incredible',
    'beautiful',
    'hope',
    'inspiring',
    'motivating',
    'joy',
    'grateful',
    'blessed',
    'winning',
    'success',
    'dream',
    'passion',
  ];
  const emotionalCues = [
    'feel',
    'emotion',
    'heart',
    'tears',
    'moved',
    'touching',
    'personal',
    'story',
    'struggle',
    'challenge',
    'overcome',
    'journey',
    'vulnerable',
  ];

  let cueCount = 0;
  for (const cue of [...positiveCues, ...emotionalCues]) {
    if (lower.includes(cue)) cueCount++;
  }

  if (cueCount >= 4) base += 20;
  else if (cueCount >= 2) base += 12;
  else if (cueCount >= 1) base += 6;

  if (
    /story|told|remember|once|i was|i felt|i learned|my experience/i.test(text)
  ) {
    base += 8;
  }

  const youCount = (text.match(/\byou\b|\byour\b/g) || []).length;
  if (youCount >= 3) base += 5;

  const words = wordCount(text);
  if (words < 30) base -= 5;

  return clamp(base, 0, 100);
}

function scoreTrendAlignment(
  input: ScoringInput,
  text: string,
  platform: ContentPlatform
): number {
  let base = 45;

  const lower = text.toLowerCase();

  if (input.category.toLowerCase().includes('news')) {
    base += 15;
  }

  if (input.category.toLowerCase().includes('tech')) {
    base += 10;
  }

  if (
    /trend|viral|popular|trending|everyone['']s talking|blowing up/i.test(text)
  ) {
    base += 8;
  }

  switch (platform) {
    case 'instagram-reels':
      base += 10;
      break;
    case 'youtube-shorts':
      base += 8;
      break;
    case 'x':
      base += 10;
      break;
    case 'linkedin':
      base += 3;
      break;
  }

  if (
    /how to|guide|tutorial|steps?|complete guide|ultimate/i.test(text)
  ) {
    base -= 3;
  }

  return clamp(base, 0, 100);
}

// ---------------------------------------------------------------------------
// Main scoring function
// ---------------------------------------------------------------------------

const FACTOR_KEYS: (keyof ScoreFactors)[] = [
  'hookStrength',
  'audienceRelevance',
  'novelty',
  'shareability',
  'emotionalAppeal',
  'trendAlignment',
];

/**
 * Analyze content and return six factor scores plus an overall prototype score.
 *
 * @param input - The content analysis input (title, description, platform, etc.)
 * @param weights - Optional custom weights; defaults to DEFAULT_WEIGHTS
 * @returns A ScoreFactors object with all six factor scores and the overall score.
 */
export function analyzeContent(
  input: ScoringInput,
  weights: ScoringWeights = DEFAULT_WEIGHTS
): ScoreFactors {
  const text = `${input.title} ${input.description}`;

  const raw: ScoreFactors = {
    hookStrength: scoreHookStrength(input, text),
    audienceRelevance: scoreAudienceRelevance(input),
    novelty: scoreNovelty(input, text),
    shareability: scoreShareability(input, input.description, input.historicalEngagement),
    emotionalAppeal: scoreEmotionalAppeal(input, text),
    trendAlignment: scoreTrendAlignment(input, text, input.platform),
    overallScore: 0, // computed below
  };

  // Apply platform adjustments
  const platformAdj = PLATFORM_ADJUSTMENTS[input.platform] || {};
  for (const key of FACTOR_KEYS) {
    const adj = platformAdj[key] ?? 1;
    raw[key] = clamp(raw[key] * adj, 0, 100);
  }

  // Apply category adjustments
  const categoryAdj = CATEGORY_ADJUSTMENTS[input.category] || {};
  for (const key of FACTOR_KEYS) {
    const adj = categoryAdj[key] ?? 1;
    raw[key] = clamp(raw[key] * adj, 0, 100);
  }

  // Weighted overall score
  const overall =
    (raw.hookStrength * weights.hookStrength) +
    (raw.audienceRelevance * weights.audienceRelevance) +
    (raw.novelty * weights.novelty) +
    (raw.shareability * weights.shareability) +
    (raw.emotionalAppeal * weights.emotionalAppeal) +
    (raw.trendAlignment * weights.trendAlignment);

  raw.overallScore = clamp(Math.round(overall * 10) / 10, 0, 100);

  return raw;
}

/** Extract description-only text for factors that should not be influenced by the title. */
function descriptionOnly(input: ScoringInput): string {
  return input.description;
}

/** Clamp a number between min and max. */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

// ---------------------------------------------------------------------------
// Result builder — converts ScoreFactors into a full AnalysisResult
// ---------------------------------------------------------------------------

/**
 * Build a complete AnalysisResult from scoring factors and the original input.
 *
 * This includes qualitative assessments (strengths, weaknesses, improvements,
 * alternative hooks, content variations) derived from the scores.
 */
export function buildAnalysisResult(
  input: {
    title: string;
    description: string;
    platform: ContentPlatform;
    category: string;
    targetAudience: string;
    /** Hashtags as a comma-separated string or a pre-parsed array. */
    hashtags?: string | string[];
    creatorFollowerCount?: number;
  },
  factors: ScoreFactors,
  hasHistoricalData: boolean
): AnalysisResult {
  // ScoreFactors is guaranteed to have overallScore at this point
  const _overall = factors.overallScore;
  const potentialLevel =
    factors.overallScore >= 70 ? 'high' : factors.overallScore >= 40 ? 'medium' : 'low';

  const strengths: string[] = [];
  if (factors.hookStrength >= 65) strengths.push('Strong attention-grabbing hook');
  if (factors.audienceRelevance >= 65) strengths.push('High relevance to target audience');
  if (factors.novelty >= 65) strengths.push('Novel angle or perspective');
  if (factors.shareability >= 65) strengths.push('Good shareability potential');
  if (factors.emotionalAppeal >= 65) strengths.push('Resonates emotionally with viewers');
  if (factors.trendAlignment >= 65) strengths.push('Aligns with current trends');
  if (factors.overallScore >= 70) strengths.push('Overall high virality potential');
  if (strengths.length === 0) strengths.push('Solid foundational concept');

  const weaknesses: string[] = [];
  if (factors.hookStrength < 45) weaknesses.push('Hook could be more attention-grabbing');
  if (factors.audienceRelevance < 45) weaknesses.push('May not fully resonate with target audience');
  if (factors.novelty < 45) weaknesses.push('Content angle could be more distinctive');
  if (factors.shareability < 45) weaknesses.push('Shareability could be improved');
  if (factors.emotionalAppeal < 45) weaknesses.push('Emotional connection could be stronger');
  if (factors.trendAlignment < 45) weaknesses.push('Trend alignment is limited');
  if (factors.overallScore < 40) weaknesses.push('Overall virality potential is currently low');

  const improvements: string[] = [];
  if (factors.hookStrength < 70)
    improvements.push('Refine the opening line to capture attention in the first 3 seconds');
  if (factors.audienceRelevance < 70)
    improvements.push('Sharpen audience targeting and use language that resonates with them');
  if (factors.novelty < 70)
    improvements.push('Add a unique twist, unexpected angle, or fresh perspective');
  if (factors.shareability < 70)
    improvements.push(
      'Include elements designed to be shared (relatable moments, useful tips, debate prompts)'
    );
  if (factors.emotionalAppeal < 70)
    improvements.push('Strengthen emotional hooks through storytelling or personal connection');
  if (factors.trendAlignment < 70)
    improvements.push('Research current trending formats and topics on the target platform');
  if (factors.overallScore < 50)
    improvements.push('Consider revisiting the core concept and format before publication');

  // Alternative hooks derived from the actual content
  const categoryLower = input.category.toLowerCase();
  const titleLower = input.title.toLowerCase();
  const alternativeHooks: string[] = [
    `What if everything you knew about ${categoryLower} was wrong?`,
    `I tried ${titleLower} so you don't have to. Here's what happened.`,
    `The truth about ${categoryLower} nobody talks about.`,
    `Stop doing ${categoryLower} like this. Try this instead.`,
    `Here's why ${titleLower} actually works (and why it won't work for everyone).`,
  ];

  // Content variations derived from the actual content
  const contentVariations: string[] = [
    `Short-form version: Cut to the core message in under 30 seconds with a single powerful visual hook.`,
    `Story-driven version: Frame the content as a personal journey with a clear beginning, conflict, and resolution.`,
    `List-based version: Present the content as a numbered list of actionable points for easy consumption and sharing.`,
    `Comparison version: Contrast two approaches or perspectives to spark discussion and engagement.`,
    `Question-driven version: Lead with a thought-provoking question that invites the audience to think and comment.`,
  ];

  // Platform-specific suggestions
  const platformSuggestions = getPlatformSuggestions(input.platform, factors);

  return {
    id: `analysis-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: input.title,
    description: input.description,
    platform: input.platform,
    category: input.category,
    targetAudience: input.targetAudience,
    hashtags: Array.isArray(input.hashtags)
      ? input.hashtags
      : input.hashtags
        ? input.hashtags.split(',').map((h) => h.trim()).filter(Boolean)
        : [],
    creatorFollowerCount: input.creatorFollowerCount,
    createdAt: new Date().toISOString(),
    viralityScore: factors.overallScore,
    potentialLevel,
    hookStrength: factors.hookStrength,
    audienceRelevance: factors.audienceRelevance,
    novelty: factors.novelty,
    shareability: factors.shareability,
    emotionalAppeal: factors.emotionalAppeal,
    trendAlignment: factors.trendAlignment,
    strengths,
    weaknesses,
    improvements,
    alternativeHooks,
    contentVariations,
    platformSuggestions,
    historicalDataUsed: hasHistoricalData,
    isPrototype: true,
  };
}

// ---------------------------------------------------------------------------
// Platform-specific suggestions
// ---------------------------------------------------------------------------

function getPlatformSuggestions(
  platform: ContentPlatform,
  factors: ScoreFactors
): string[] {
  const suggestions: string[] = [];

  switch (platform) {
    case 'instagram-reels':
      suggestions.push(
        'Lead with a visually striking first frame and on-screen text hook within the first 3 seconds.'
      );
      suggestions.push(
        'Use trending audio when relevant, but ensure it supports the core message rather than distracting from it.'
      );
      if (factors.hookStrength < 60) {
        suggestions.push(
          'Test multiple hook styles (visual, text overlay, spoken) in your first 3 seconds to see which retains viewers best.'
        );
      }
      break;

    case 'youtube-shorts':
      suggestions.push(
        'Keep the opening tighter than on long-form YouTube — the first second determines whether viewers scroll.'
      );
      suggestions.push(
        'Use on-screen captions since many Shorts are watched without sound.'
      );
      if (factors.shareability < 60) {
        suggestions.push(
          'Add a clear reason to share near the end — a surprising insight, a useful tip, or a relatable moment.'
        );
      }
      break;

    case 'linkedin':
      suggestions.push(
        'Open with a professional insight or contrarian take that invites professionals to reflect or debate.'
      );
      suggestions.push(
        'Structure the post with short paragraphs and white space for scannability on mobile.'
      );
      if (factors.audienceRelevance < 60) {
        suggestions.push(
          'Narrow the framing to a specific professional role or industry to increase relevance and comment quality.'
        );
      }
      break;

    case 'x':
      suggestions.push(
        'Make the first line count — the opening words are the main driver of whether someone reads on.'
      );
      suggestions.push(
        'Consider a threaded structure if the idea needs more than a few lines to land.'
      );
      if (factors.novelty < 60) {
        suggestions.push(
          'Lead with a perspective or data point that is not already widespread in the conversation.'
        );
      }
      break;
  }

  return suggestions;
}

// ---------------------------------------------------------------------------
// Validation helpers
// ---------------------------------------------------------------------------

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateAnalysisInput(input: {
  title: string;
  description: string;
  platform: ContentPlatform;
  category: string;
  targetAudience: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.title || input.title.trim().length === 0) {
    errors.title = 'Title or idea is required';
  } else if (input.title.trim().length < 4) {
    errors.title = 'Title must be at least 4 characters';
  } else if (input.title.trim().length > 200) {
    errors.title = 'Title must be under 200 characters';
  }

  if (!input.description || input.description.trim().length === 0) {
    errors.description = 'Description or script is required';
  } else if (input.description.trim().length < 15) {
    errors.description = 'Description must be at least 15 characters';
  } else if (input.description.trim().length > 5000) {
    errors.description = 'Description must be under 5000 characters';
  }

  if (!input.platform) {
    errors.platform = 'Platform is required';
  }

  if (!input.category) {
    errors.category = 'Category is required';
  }

  if (!input.targetAudience) {
    errors.targetAudience = 'Target audience is required';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

// ---------------------------------------------------------------------------
// Type exports (re-exported for convenience)
// ---------------------------------------------------------------------------

export type { ScoringWeights, ScoreFactors, ScoringInput };
