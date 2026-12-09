/**
 * DEMO / PROTOTYPE DATA GENERATOR
 * ------------------------------
 * This module generates realistic-looking demo data for development
 * and presentation purposes. All scores are heuristic estimates.
 *
 * IMPORTANT: These are NOT predictions from a trained ML model.
 * See the ML service module for production scoring when available.
 */

import {
  AnalysisResult,
  ContentIdea,
  TrendTopic,
  StartupAnalysis,
  ContentPlatform,
} from '@/types';

// Deterministic pseudo-random for reproducible demo data
function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function randomFrom<T>(arr: T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function scoreToLevel(score: number): 'low' | 'medium' | 'high' {
  if (score >= 70) return 'high';
  if (score >= 40) return 'medium';
  return 'low';
}

// ---------------------------------------------------------------------------
// Content Analysis Result Generator
// ---------------------------------------------------------------------------

export function generateAnalysisResult(input: {
  title: string;
  description: string;
  platform: ContentPlatform;
  category: string;
  targetAudience: string;
  hashtags: string;
  creatorFollowerCount?: number;
}): AnalysisResult {
  const rng = seededRandom(
    input.title.length +
      input.description.length +
      input.platform.length +
      input.category.length +
      input.targetAudience.length
  );

  // Heuristic prototype scoring based on demo heuristics.
  // These weights are illustrative only and are not empirically validated.
  const baseScore = 30 + rng() * 40;

  const platformBonus: Record<ContentPlatform, number> = {
    'instagram-reels': 8,
    'youtube-shorts': 10,
    linkedin: 5,
    x: 6,
  };

  const categoryBonus: Record<string, number> = {
    'Educational': 5,
    'Entertaining': 8,
    'Inspirational': 6,
    'Productivity': 4,
    'Tech & Innovation': 7,
    'Business & Finance': 5,
    'Health & Wellness': 4,
    'Lifestyle': 3,
    'Entertainment': 8,
    'News & Current Events': 6,
    'How-to & Tutorials': 5,
    'Behind the Scenes': 4,
    'Other': 2,
  };

  const titleLength = input.title.length;
  const descriptionLength = input.description.length;

  // Hook strength heuristic: shorter, punchier titles score higher in this prototype
  const titleScore = clamp(10 + (titleLength > 0 ? Math.min(titleLength, 60) * 0.3 : 0), 0, 100);

  // Audience relevance heuristic
  const audienceScore = clamp(40 + rng() * 50, 0, 100);

  // Novelty heuristic
  const noveltyScore = clamp(30 + rng() * 60, 0, 100);

  // Shareability heuristic
  const shareabilityScore = clamp(
    baseScore * 0.4 +
      (descriptionLength > 100 ? 10 : 0) +
      (descriptionLength > 300 ? 5 : 0) +
      rng() * 20,
    0,
    100
  );

  // Emotional appeal heuristic
  const emotionalScore = clamp(25 + rng() * 60, 0, 100);

  // Trend alignment heuristic (demo only — no live trend data)
  const trendScore = clamp(35 + rng() * 50, 0, 100);

  const platformBonusValue = platformBonus[input.platform] || 0;
  const categoryBonusValue = categoryBonus[input.category] || 0;
  const followerBoost = input.creatorFollowerCount
    ? clamp(Math.log10(input.creatorFollowerCount + 1) * 2, 0, 10)
    : 0;

  const viralityScore = clamp(
    baseScore +
      platformBonusValue +
      categoryBonusValue +
      followerBoost +
      (titleScore > 50 ? 5 : 0),
    0,
    100
  );

  const potentialLevel = scoreToLevel(viralityScore);

  const strengths: string[] = [];
  if (titleScore > 60) strengths.push('Strong attention-grabbing hook');
  if (audienceScore > 60) strengths.push('High relevance to target audience');
  if (noveltyScore > 60) strengths.push('Novel angle or perspective');
  if (shareabilityScore > 60) strengths.push('Good shareability potential');
  if (emotionalScore > 60) strengths.push('Resonates emotionally with viewers');
  if (trendScore > 60) strengths.push('Aligns with current trends');
  if (viralityScore >= 70) strengths.push('Overall high virality potential');
  if (strengths.length === 0) strengths.push('Solid foundational concept');

  const weaknesses: string[] = [];
  if (titleScore < 40) weaknesses.push('Hook could be more attention-grabbing');
  if (audienceScore < 40) weaknesses.push('May not fully resonate with target audience');
  if (noveltyScore < 40) weaknesses.push('Content angle could be more distinctive');
  if (shareabilityScore < 40) weaknesses.push('Shareability could be improved');
  if (emotionalScore < 40) weaknesses.push('Emotional connection could be stronger');
  if (trendScore < 40) weaknesses.push('Trend alignment is limited');
  if (viralityScore < 40) weaknesses.push('Overall virality potential is currently low');

  const improvements: string[] = [];
  if (titleScore < 70) improvements.push('Refine the opening line to capture attention in the first 3 seconds');
  if (audienceScore < 70) improvements.push('Sharpen audience targeting and use language that resonates with them');
  if (noveltyScore < 70) improvements.push('Add a unique twist, unexpected angle, or fresh perspective');
  if (shareabilityScore < 70) improvements.push('Include elements designed to be shared (relatable moments, useful tips, debate prompts)');
  if (emotionalScore < 70) improvements.push('Strengthen emotional hooks through storytelling or personal connection');
  if (trendScore < 70) improvements.push('Research current trending formats and topics on the target platform');
  if (viralityScore < 50)
    improvements.push('Consider revisiting the core concept and format before publication');

  const alternativeHooks: string[] = [
    `What if everything you knew about ${input.category.toLowerCase()} was wrong?`,
    `I tried ${input.title.toLowerCase()} so you don't have to. Here's what happened.`,
    `The truth about ${input.category.toLowerCase()} nobody talks about.`,
    `Stop doing ${input.category.toLowerCase()} like this. Try this instead.`,
    `Here's why ${input.title.toLowerCase()} actually works (and why it won't work for everyone).`,
  ];

  const contentVariations: string[] = [
    `Short-form version: Cut to the core message in under 30 seconds with a single powerful visual hook.`,
    `Story-driven version: Frame the content as a personal journey with a clear beginning, conflict, and resolution.`,
    `List-based version: Present the content as a numbered list of actionable points for easy consumption and sharing.`,
    `Comparison version: Contrast two approaches or perspectives to spark discussion and engagement.`,
    `Question-driven version: Lead with a thought-provoking question that invites the audience to think and comment.`,
  ];

  return {
    id: `analysis-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: input.title,
    description: input.description,
    platform: input.platform,
    category: input.category,
    targetAudience: input.targetAudience,
    hashtags: input.hashtags
      ? input.hashtags.split(',').map((h) => h.trim()).filter(Boolean)
      : [],
    creatorFollowerCount: input.creatorFollowerCount,
    createdAt: new Date().toISOString(),
    viralityScore: Math.round(viralityScore * 10) / 10,
    potentialLevel,
    hookStrength: Math.round(titleScore * 10) / 10,
    audienceRelevance: Math.round(audienceScore * 10) / 10,
    novelty: Math.round(noveltyScore * 10) / 10,
    shareability: Math.round(shareabilityScore * 10) / 10,
    emotionalAppeal: Math.round(emotionalScore * 10) / 10,
    trendAlignment: Math.round(trendScore * 10) / 10,
    strengths,
    weaknesses,
    improvements,
    alternativeHooks,
    contentVariations,
    platformSuggestions: [],
    historicalDataUsed: false,
    isPrototype: true,
  };
}

// ---------------------------------------------------------------------------
// Content Idea Generator
// ---------------------------------------------------------------------------

export function generateContentIdeas(params: {
  niche: string;
  targetAudience: string;
  platform: ContentPlatform;
}): ContentIdea[] {
  const rng = seededRandom(params.niche.length + params.targetAudience.length + params.platform.length);

  const hooks = [
    `The one ${params.niche.toLowerCase()} mistake that's costing you thousands`,
    `Why nobody talks about ${params.niche.toLowerCase()} (until now)`,
    `I spent ${rng() > 0.5 ? '30 days' : '2 weeks'} testing ${params.niche.toLowerCase()} — here's the result`,
    `Stop starting your ${params.niche.toLowerCase()} journey like this`,
    `The ${params.niche.toLowerCase()} hack that actually works`,
    `What ${params.targetAudience.toLowerCase()} needs to hear about ${params.niche.toLowerCase()}`,
    `I tried ${params.niche.toLowerCase()} for a month. This is what changed.`,
    `The uncomfortable truth about ${params.niche.toLowerCase()}`,
    `How to ${params.niche.toLowerCase()} without burning out`,
    `If you only remember one thing about ${params.niche.toLowerCase()}, remember this`,
  ];

  const formats = [
    'Quick tutorial (under 60 seconds)',
    'Before/after demonstration',
    'Myth vs. fact breakdown',
    'Personal story with a lesson',
    'Step-by-step walkthrough',
    'Reaction or commentary',
    'Listicle with actionable points',
    'Challenge or experiment result',
    'Expert tip or insight share',
    'Behind-the-scenes look',
  ];

  const reasons = [
    `Taps into a common pain point in ${params.niche.toLowerCase()}`,
    `Offers immediate, actionable value to ${params.targetAudience.toLowerCase()}`,
    `Uses a curiosity-driven hook to drive initial engagement`,
    `Positions the creator as a trusted voice in ${params.niche.toLowerCase()}`,
    `Encourages saves and shares through practical content`,
    `Leverages the current interest in ${params.niche.toLowerCase()} topics`,
    `Designed for high retention with a strong opening hook`,
    `Invites comments and discussion through a relatable angle`,
    `Balances educational value with entertaining delivery`,
    `Targets an underserved question within the ${params.niche.toLowerCase()} niche`,
  ];

  const ctas = [
    'Save this for your next ${params.niche.toLowerCase()} project',
    'Share this with someone who needs to hear it',
    'Comment with your biggest ${params.niche.toLowerCase()} challenge',
    'Follow for more ${params.niche.toLowerCase()} tips and insights',
    'Try this and let me know how it goes in the comments',
    'Bookmark this for your next content planning session',
    'Tag a friend who should see this',
    'Click the link in bio to go deeper on this topic',
    'What would you add? Drop your take below',
    'Share your result after trying this approach',
  ];

  return Array.from({ length: 10 }, (_, i) => {
    const score = clamp(40 + rng() * 55, 0, 100);
    return {
      id: `idea-${i + 1}-${Date.now()}`,
      title: `${params.niche} Idea #${i + 1}`,
      hook: hooks[i % hooks.length].replace('${params.niche.toLowerCase()}', params.niche.toLowerCase()).replace('${params.targetAudience.toLowerCase()}', params.targetAudience.toLowerCase()),
      format: formats[i % formats.length],
      targetAudience: params.targetAudience,
      reason: reasons[i % reasons.length],
      callToAction: ctas[i % ctas.length]
        .replace('${params.niche.toLowerCase()}', params.niche.toLowerCase())
        .replace('${params.targetAudience.toLowerCase()}', params.targetAudience.toLowerCase()),
      estimatedScore: Math.round(score * 10) / 10,
    };
  });
}

// ---------------------------------------------------------------------------
// Trend Topics (Mock Data)
// ---------------------------------------------------------------------------

export function generateTrendTopics(): TrendTopic[] {
  const rng = seededRandom(42);

  const topicTemplates = [
    { name: 'Micro-Learning Moments', category: 'Education' },
    { name: 'Behind-the-Scenes Authenticity', category: 'Lifestyle' },
    { name: 'AI-Assisted Productivity', category: 'Tech & Innovation' },
    { name: 'Nostalgia Content Revival', category: 'Entertainment' },
    { name: 'Quick Pressure Cooking Hacks', category: 'Health & Wellness' },
    { name: 'Side Hustle Transparency', category: 'Business & Finance' },
    { name: 'Desk Setup Aesthetics', category: 'Lifestyle' },
    { name: 'Quick Fitness Micro-Workouts', category: 'Health & Wellness' },
    { name: 'Career Pivot Stories', category: 'Business & Finance' },
    { name: 'Smart Home Tutorials', category: 'Tech & Innovation' },
  ];

  return topicTemplates.map((t, i) => {
    const growth = 20 + rng() * 70;
    return {
      id: `trend-${i + 1}`,
      name: t.name,
      category: t.category,
      growthRate: Math.round(growth * 10) / 10,
      audienceRelevance: Math.round((50 + rng() * 45) * 10) / 10,
      competition: rng() > 0.6 ? 'high' : rng() > 0.3 ? 'medium' : 'low',
      relatedContentIdeas: [
        `How I use ${t.name.toLowerCase()} in my daily routine`,
        `${t.name}: What beginners get wrong`,
        `The "${t.name}" trend explained in 60 seconds`,
        `Why "${t.name}" is getting so much attention right now`,
        `Try this ${t.name.toLowerCase()} approach tomorrow`,
      ],
      opportunities: [
        `Low barrier to entry for new creators`,
        `High potential for shareable, accessible content`,
        `Can be adapted across multiple platforms`,
        `Encourages community participation and remixes`,
      ],
      isMockData: true,
    };
  });
}

// ---------------------------------------------------------------------------
// Startup Analysis Generator
// ---------------------------------------------------------------------------

export function generateStartupAnalysis(input: {
  startupName: string;
  problemStatement: string;
  productDescription: string;
  targetMarket: string;
  usp: string;
  businessCategory: string;
}): StartupAnalysis {
  const rng = seededRandom(
    input.startupName.length +
      input.problemStatement.length +
      input.productDescription.length +
      input.targetMarket.length +
      input.usp.length
  );

  const problemClarity = clamp(50 + rng() * 45, 0, 100);
  const targetAudienceScore = clamp(45 + rng() * 50, 0, 100);
  const differentiation = clamp(40 + rng() * 55, 0, 100);
  const socialSharingPotential = clamp(35 + rng() * 60, 0, 100);
  const contentMarketingOpportunities = clamp(40 + rng() * 55, 0, 100);

  const strengths: string[] = [];
  if (problemClarity > 60) strengths.push('Problem statement is clearly articulated');
  if (targetAudienceScore > 60) strengths.push('Well-defined target market');
  if (differentiation > 60) strengths.push('Clear points of differentiation');
  if (socialSharingPotential > 60) strengths.push('Strong potential for social sharing and word-of-mouth');
  if (contentMarketingOpportunities > 60) strengths.push('Good content marketing angles available');
  if (strengths.length === 0) strengths.push('Coherent early-stage concept with room to grow');

  const weaknesses: string[] = [];
  if (problemClarity < 50) weaknesses.push('Problem statement could be more specific and compelling');
  if (targetAudienceScore < 50) weaknesses.push('Target audience definition needs sharper focus');
  if (differentiation < 50) weaknesses.push('Differentiation from existing solutions is not yet clear');
  if (socialSharingPotential < 50) weaknesses.push('Viral or sharing hooks are underdeveloped');
  if (contentMarketingOpportunities < 50) weaknesses.push('Content marketing opportunities are not fully explored');
  if (weaknesses.length === 0) weaknesses.push('Some areas can still be strengthened as the concept evolves');

  const risks: string[] = [
    'Early-stage assumption risk — validate demand before heavy investment',
    'Competitive landscape may shift quickly; monitor new entrants',
    'Audience fit needs real-world testing with the target segment',
    'Scaling assumptions should be tested before building full capacity',
    'Message clarity may evolve as customer feedback comes in',
  ];

  const launchStrategies: string[] = [
    `Start with a focused launch to a small ${input.targetMarket.toLowerCase()} segment and iterate based on feedback.`,
    `Build a content series around the problem you're solving to attract early interest.`,
    `Offer a limited free trial or early-access program to gather real usage data.`,
    `Partner with a creator or community in the ${input.businessCategory.toLowerCase()} space for initial reach.`,
    `Document the build-in-public journey to attract early supporters and feedback.`,
  ];

  return {
    id: `startup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    startupName: input.startupName,
    problemStatement: input.problemStatement,
    productDescription: input.productDescription,
    targetMarket: input.targetMarket,
    usp: input.usp,
    businessCategory: input.businessCategory,
    createdAt: new Date().toISOString(),
    problemClarity: Math.round(problemClarity * 10) / 10,
    targetAudienceScore: Math.round(targetAudienceScore * 10) / 10,
    differentiation: Math.round(differentiation * 10) / 10,
    socialSharingPotential: Math.round(socialSharingPotential * 10) / 10,
    contentMarketingOpportunities: Math.round(contentMarketingOpportunities * 10) / 10,
    strengths,
    weaknesses,
    risks,
    launchStrategies,
  };
}
