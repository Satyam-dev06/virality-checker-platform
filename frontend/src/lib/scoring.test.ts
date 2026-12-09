/**
 * Unit tests for the Content Virality Scoring Engine.
 *
 * These tests verify that the heuristic scoring logic:
 * - Returns scores in the 0–100 range
 * - Produces different results for different inputs
 * - Handles empty/minimal input gracefully
 * - Handles long content without breaking
 * - Handles missing optional fields
 * - Produces platform-specific differences
 * - Correctly applies weights
 */

import { describe, it, expect } from 'vitest';
import {
  analyzeContent,
  buildAnalysisResult,
  validateAnalysisInput,
  DEFAULT_WEIGHTS,
  type ScoringInput,
  type ScoreFactors,
  type ScoringWeights,
} from '@/lib/scoring';
import { ContentPlatform } from '@/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function baseInput(overrides: Partial<ScoringInput> = {}): ScoringInput {
  return {
    title: 'How to Build a Second Brain',
    description:
      'A practical guide to organizing your digital life using proven note-taking systems. Learn how to capture, organize, and retrieve information efficiently.',
    platform: 'instagram-reels' as ContentPlatform,
    category: 'Productivity',
    targetAudience: 'Professionals',
    creatorFollowerCount: 5000,
    ...overrides,
  };
}

function assertScoresInRange(factors: ScoreFactors): void {
  const fields: (keyof ScoreFactors)[] = [
    'hookStrength',
    'audienceRelevance',
    'novelty',
    'shareability',
    'emotionalAppeal',
    'trendAlignment',
    'overallScore',
  ];
  for (const field of fields) {
    expect(factors[field]).toBeGreaterThanOrEqual(0);
    expect(factors[field]).toBeLessThanOrEqual(100);
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('Scoring Engine', () => {
  describe('analyzeContent', () => {
    it('returns all six factor scores plus an overall score', () => {
      const factors = analyzeContent(baseInput());
      expect(factors).toHaveProperty('hookStrength');
      expect(factors).toHaveProperty('audienceRelevance');
      expect(factors).toHaveProperty('novelty');
      expect(factors).toHaveProperty('shareability');
      expect(factors).toHaveProperty('emotionalAppeal');
      expect(factors).toHaveProperty('trendAlignment');
      expect(factors).toHaveProperty('overallScore');
    });

    it('keeps every score between 0 and 100', () => {
      const short = analyzeContent(baseInput({ description: 'Short.' }));
      assertScoresInRange(short);

      const long = analyzeContent(baseInput({ description: 'word '.repeat(500) }));
      assertScoresInRange(long);

      const empty = analyzeContent(baseInput({ description: '' }));
      assertScoresInRange(empty);
    });

    it('produces different scores for different content', () => {
      const a = analyzeContent(baseInput({
        title: 'Cats are great',
        description: 'Cats are great because they are cats and they do cat things.',
      }));
      const b = analyzeContent(baseInput({
        title: 'Quantum physics explained',
        description: 'This is a detailed explanation of quantum physics and how it works in the universe.',
      }));
      // Different description lengths and content should produce at least one different factor
      const allSame =
        a.hookStrength === b.hookStrength &&
        a.audienceRelevance === b.audienceRelevance &&
        a.novelty === b.novelty &&
        a.shareability === b.shareability &&
        a.emotionalAppeal === b.emotionalAppeal &&
        a.trendAlignment === b.trendAlignment;
      expect(allSame).toBe(false);
    });

    it('does not return the same overall score for very different inputs', () => {
      const results = [
        analyzeContent(baseInput({
          title: 'Short cats',
          description: 'Cats are short. They meow.',
          platform: 'instagram-reels' as ContentPlatform,
          category: 'Entertainment',
          targetAudience: 'Gen Z (18-24)',
        })).overallScore,
        analyzeContent(baseInput({
          title: 'Quantum Physics and You',
          description: 'A deeply researched exploration of quantum entanglement, particle physics, and how these concepts affect modern technology and computing. Includes detailed explanations and diagrams.',
          platform: 'linkedin' as ContentPlatform,
          category: 'Tech & Innovation',
          targetAudience: 'Professionals',
        })).overallScore,
        analyzeContent(baseInput({
          title: '10 Morning Habits',
          description: '1. Wake up early. 2. Drink water. 3. Exercise. 4. Meditate. 5. Plan your day. 6. Read. 7. Journal. 8. Eat healthy. 9. Stay focused. 10. Be consistent.',
          platform: 'youtube-shorts' as ContentPlatform,
          category: 'Productivity',
          targetAudience: 'Entrepreneurs',
        })).overallScore,
      ];
      const unique = new Set(results);
      expect(unique.size).toBeGreaterThan(1);
    });

    it('handles missing optional fields without throwing', () => {
      const input: ScoringInput = {
        title: 'Minimal Title',
        description: 'Minimal description that is long enough to pass.',
        platform: 'x' as ContentPlatform,
        category: 'Other',
        targetAudience: 'General Audience',
        // creatorFollowerCount, hashtags, historicalEngagement omitted
      };
      expect(() => analyzeContent(input)).not.toThrow();
      const factors = analyzeContent(input);
      assertScoresInRange(factors);
    });

    it('handles empty description gracefully', () => {
      const input = baseInput({ description: '' });
      expect(() => analyzeContent(input)).not.toThrow();
      const factors = analyzeContent(input);
      assertScoresInRange(factors);
    });

    it('handles very long content without throwing', () => {
      const veryLong = 'word '.repeat(2000);
      const input = baseInput({ description: veryLong });
      expect(() => analyzeContent(input)).not.toThrow();
      const factors = analyzeContent(input);
      assertScoresInRange(factors);
    });

    it('applies platform-specific differences', () => {
      const instagram = analyzeContent(baseInput({ platform: 'instagram-reels' as ContentPlatform }));
      const linkedin = analyzeContent(baseInput({ platform: 'linkedin' as ContentPlatform }));
      const x = analyzeContent(baseInput({ platform: 'x' as ContentPlatform }));
      const youtube = analyzeContent(baseInput({ platform: 'youtube-shorts' as ContentPlatform }));

      // At least some factor should differ across platforms for the same content
      const allSame =
        instagram.hookStrength === linkedin.hookStrength &&
        instagram.hookStrength === x.hookStrength &&
        instagram.hookStrength === youtube.hookStrength;
      expect(allSame).toBe(false);
    });

    it('produces different results across categories', () => {
      const tech = analyzeContent(baseInput({ category: 'Tech & Innovation' }));
      const lifestyle = analyzeContent(baseInput({ category: 'Lifestyle' }));
      const news = analyzeContent(baseInput({ category: 'News & Current Events' }));

      const allSame =
        tech.hookStrength === lifestyle.hookStrength &&
        tech.hookStrength === news.hookStrength;
      expect(allSame).toBe(false);
    });

    it('uses the provided weights to compute the overall score', () => {
      const customWeights: ScoringWeights = {
        hookStrength: 0.5,
        audienceRelevance: 0.1,
        novelty: 0.1,
        shareability: 0.1,
        emotionalAppeal: 0.1,
        trendAlignment: 0.1,
      };
      const factors = analyzeContent(baseInput(), customWeights);
      // With hook weight 0.5, overall should be closer to hookStrength
      const defaultFactors = analyzeContent(baseInput(), DEFAULT_WEIGHTS);

      // Overall should be different with different weights
      expect(factors.overallScore).not.toBe(defaultFactors.overallScore);
    });

    it('weights sum to 1.0 by default', () => {
      const sum = Object.values(DEFAULT_WEIGHTS).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 5);
    });

    it('captures historical engagement when provided', () => {
      const withHistory = analyzeContent(baseInput({
        historicalEngagement: {
          views: 10000,
          likes: 2000,
          comments: 300,
          shares: 500,
        },
      }));
      const withoutHistory = analyzeContent(baseInput());

      // Shareability should differ because historical data affects that factor
      expect(withHistory.shareability).not.toBe(withoutHistory.shareability);
    });

    it('does not use historical data when omitted', () => {
      const input = baseInput();
      const factors = analyzeContent(input);
      assertScoresInRange(factors);
    });

    it('scores question hooks higher than statements in this prototype', () => {
      const question = analyzeContent(baseInput({
        description: 'Have you ever wondered how to organize your entire life? Here is how.',
      }));
      const statement = analyzeContent(baseInput({
        description: 'This is a guide about organizing your life.',
      }));
      // The question version should have a higher hook strength in this prototype
      expect(question.hookStrength).toBeGreaterThan(statement.hookStrength);
    });

    it('scores list-based content higher on shareability', () => {
      const list = analyzeContent(baseInput({
        description: '5 tips to improve your productivity today. 1. Wake up early. 2. Plan your day. 3. Focus on one thing.',
      }));
      const nonList = analyzeContent(baseInput({
        description: 'This is something about productivity and how it works in general.',
      }));
      expect(list.shareability).toBeGreaterThan(nonList.shareability);
    });

    it('scores emotional language higher on emotional appeal', () => {
      const emotional = analyzeContent(baseInput({
        description: 'I felt so inspired by this journey of overcoming challenges with love and hope.',
      }));
      const neutral = analyzeContent(baseInput({
        description: 'The system processes data efficiently.',
      }));
      expect(emotional.emotionalAppeal).toBeGreaterThan(neutral.emotionalAppeal);
    });
  });

  describe('buildAnalysisResult', () => {
    it('returns a complete AnalysisResult', () => {
      const factors = analyzeContent(baseInput());
      const result = buildAnalysisResult(
        {
          title: baseInput().title,
          description: baseInput().description,
          platform: baseInput().platform,
          category: baseInput().category,
          targetAudience: baseInput().targetAudience,
          hashtags: '#test',
          creatorFollowerCount: 5000,
        },
        factors,
        false
      );

      expect(result).toHaveProperty('id');
      expect(result).toHaveProperty('title');
      expect(result).toHaveProperty('viralityScore');
      expect(result).toHaveProperty('potentialLevel');
      expect(result).toHaveProperty('strengths');
      expect(result).toHaveProperty('weaknesses');
      expect(result).toHaveProperty('improvements');
      expect(result).toHaveProperty('alternativeHooks');
      expect(result).toHaveProperty('contentVariations');
      expect(result).toHaveProperty('platformSuggestions');
      expect(result).toHaveProperty('historicalDataUsed');
      expect(result).toHaveProperty('isPrototype');
      expect(result.isPrototype).toBe(true);
    });

    it('sets potentialLevel based on overall score', () => {
      const highFactors: ScoreFactors = {
        hookStrength: 80,
        audienceRelevance: 80,
        novelty: 80,
        shareability: 80,
        emotionalAppeal: 80,
        trendAlignment: 80,
        overallScore: 85,
      };
      const highResult = buildAnalysisResult(
        baseInput(),
        highFactors,
        false
      );
      expect(highResult.potentialLevel).toBe('high');

      const lowFactors: ScoreFactors = {
        hookStrength: 20,
        audienceRelevance: 20,
        novelty: 20,
        shareability: 20,
        emotionalAppeal: 20,
        trendAlignment: 20,
        overallScore: 20,
      };
      const lowResult = buildAnalysisResult(
        baseInput(),
        lowFactors,
        false
      );
      expect(lowResult.potentialLevel).toBe('low');

      const midFactors: ScoreFactors = {
        hookStrength: 50,
        audienceRelevance: 50,
        novelty: 50,
        shareability: 50,
        emotionalAppeal: 50,
        trendAlignment: 50,
        overallScore: 50,
      };
      const midResult = buildAnalysisResult(
        baseInput(),
        midFactors,
        false
      );
      expect(midResult.potentialLevel).toBe('medium');
    });

    it('includes platform-specific suggestions', () => {
      const factors = analyzeContent(baseInput({ platform: 'linkedin' as ContentPlatform }));
      const result = buildAnalysisResult(
        baseInput({ platform: 'linkedin' as ContentPlatform }),
        factors,
        false
      );
      expect(result.platformSuggestions.length).toBeGreaterThan(0);
      // Suggestions should reference professional/linkedin context
      const firstSuggestion = result.platformSuggestions[0].toLowerCase();
      expect(firstSuggestion).toMatch(/professional|contrarian|post|paragraph/i);
    });

    it('records whether historical data was used', () => {
      const factors = analyzeContent(baseInput());
      const withHistory = buildAnalysisResult(baseInput(), factors, true);
      const withoutHistory = buildAnalysisResult(baseInput(), factors, false);
      expect(withHistory.historicalDataUsed).toBe(true);
      expect(withoutHistory.historicalDataUsed).toBe(false);
    });
  });

  describe('validateAnalysisInput', () => {
    it('rejects empty input', () => {
      const result = validateAnalysisInput({
        title: '',
        description: '',
        platform: 'instagram-reels' as ContentPlatform,
        category: 'Other',
        targetAudience: 'General Audience',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.title).toBeDefined();
      expect(result.errors.description).toBeDefined();
    });

    it('rejects title that is too short', () => {
      const result = validateAnalysisInput({
        title: 'ab',
        description: 'A description that is long enough.',
        platform: 'instagram-reels' as ContentPlatform,
        category: 'Other',
        targetAudience: 'General Audience',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.title).toBe('Title must be at least 4 characters');
    });

    it('rejects title that is too long', () => {
      const result = validateAnalysisInput({
        title: 'a'.repeat(201),
        description: 'A description that is long enough.',
        platform: 'instagram-reels' as ContentPlatform,
        category: 'Other',
        targetAudience: 'General Audience',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.title).toBe('Title must be under 200 characters');
    });

    it('rejects description that is too short', () => {
      const result = validateAnalysisInput({
        title: 'Valid Title Here',
        description: 'Short.',
        platform: 'instagram-reels' as ContentPlatform,
        category: 'Other',
        targetAudience: 'General Audience',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.description).toBe('Description must be at least 15 characters');
    });

    it('rejects description that is too long', () => {
      const result = validateAnalysisInput({
        title: 'Valid Title Here',
        description: 'x'.repeat(5001),
        platform: 'instagram-reels' as ContentPlatform,
        category: 'Other',
        targetAudience: 'General Audience',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.description).toBe('Description must be under 5000 characters');
    });

    it('accepts valid input', () => {
      const result = validateAnalysisInput({
        title: 'Valid Title Here',
        description: 'A description that is long enough to pass validation.',
        platform: 'instagram-reels' as ContentPlatform,
        category: 'Other',
        targetAudience: 'General Audience',
      });
      expect(result.valid).toBe(true);
      expect(Object.keys(result.errors).length).toBe(0);
    });

    it('rejects missing platform', () => {
      const result = validateAnalysisInput({
        title: 'Valid Title Here',
        description: 'A description that is long enough to pass validation.',
        platform: undefined as unknown as ContentPlatform,
        category: 'Other',
        targetAudience: 'General Audience',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.platform).toBeDefined();
    });

    it('rejects missing category', () => {
      const result = validateAnalysisInput({
        title: 'Valid Title Here',
        description: 'A description that is long enough to pass validation.',
        platform: 'instagram-reels' as ContentPlatform,
        category: '',
        targetAudience: 'General Audience',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.category).toBeDefined();
    });

    it('rejects missing target audience', () => {
      const result = validateAnalysisInput({
        title: 'Valid Title Here',
        description: 'A description that is long enough to pass validation.',
        platform: 'instagram-reels' as ContentPlatform,
        category: 'Other',
        targetAudience: '',
      });
      expect(result.valid).toBe(false);
      expect(result.errors.targetAudience).toBeDefined();
    });
  });

  describe('edge cases', () => {
    it('handles unicode and special characters', () => {
      const input = baseInput({
        title: '🎯 5 Killer Hooks That Convert 🚀',
        description: 'Learn how to use emojis, questions, and power words. “This changed everything.”',
      });
      expect(() => analyzeContent(input)).not.toThrow();
      assertScoresInRange(analyzeContent(input));
    });

    it('handles newlines and formatting characters', () => {
      const input = baseInput({
        description: 'Line one.\nLine two.\n\nLine four.',
      });
      expect(() => analyzeContent(input)).not.toThrow();
      assertScoresInRange(analyzeContent(input));
    });

    it('handles numeric-heavy content', () => {
      const input = baseInput({
        title: 'I made $12,500 in 30 days',
        description: 'Here are the 7 steps I used: 1) Step one, 2) Step two, 3) Step three, 4) Step four, 5) Step five, 6) Step six, 7) Step seven.',
      });
      expect(() => analyzeContent(input)).not.toThrow();
      const factors = analyzeContent(input);
      assertScoresInRange(factors);
      // Numeric specificity should boost hook strength in this prototype
      expect(factors.hookStrength).toBeGreaterThan(40);
    });

    it('handles single-word inputs without crashing', () => {
      const input = baseInput({ title: 'Hello', description: 'World.' });
      expect(() => analyzeContent(input)).not.toThrow();
      assertScoresInRange(analyzeContent(input));
    });

    it('ensures overall score reflects weighted average of factors', () => {
      const factors = analyzeContent(baseInput());
      const recomputed =
        factors.hookStrength * DEFAULT_WEIGHTS.hookStrength +
        factors.audienceRelevance * DEFAULT_WEIGHTS.audienceRelevance +
        factors.novelty * DEFAULT_WEIGHTS.novelty +
        factors.shareability * DEFAULT_WEIGHTS.shareability +
        factors.emotionalAppeal * DEFAULT_WEIGHTS.emotionalAppeal +
        factors.trendAlignment * DEFAULT_WEIGHTS.trendAlignment;
      expect(factors.overallScore).toBeCloseTo(recomputed, 1);
    });
  });
});
