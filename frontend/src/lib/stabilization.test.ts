import { describe, it, expect, vi, afterEach } from 'vitest';
import { analyzeContent, ApiError, checkApiHealth } from '@/lib/api';
import { generateContentIdeas, generateTrendTopics } from '@/lib/demo-data';
import { validateAnalysisInput } from '@/lib/scoring';
import { CONTENT_CATEGORIES } from '@/types';

describe('Stabilization regression tests', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('demo-data fixes (BUG-04 & BUG-08)', () => {
    it('interpolates niche into all generated idea hooks and CTAs without raw template syntax', () => {
      const ideas = generateContentIdeas({
        niche: 'AI Productivity',
        targetAudience: 'Professionals',
        platform: 'linkedin',
      });
      expect(ideas).toHaveLength(10);
      for (const idea of ideas) {
        expect(idea.hook).not.toContain('${');
        expect(idea.callToAction).not.toContain('${');
      }
      expect(ideas[0].callToAction).toContain('ai productivity');
    });

    it('uses valid CONTENT_CATEGORIES and labels demo trends as mock data', () => {
      const trends = generateTrendTopics();
      expect(trends.length).toBeGreaterThan(0);
      for (const trend of trends) {
        expect(trend.isMockData).toBe(true);
        expect(CONTENT_CATEGORIES).toContain(trend.category);
      }
    });
  });

  describe('validation alignment (BUG-06)', () => {
    it('accepts 4-char title and 15-char description matching backend TypeBox schema', () => {
      const res = validateAnalysisInput({
        title: 'Test',
        description: '123456789012345',
        platform: 'x',
        category: 'Other',
        targetAudience: 'General Audience',
      });
      expect(res.valid).toBe(true);
    });
  });

  describe('API client requestEnvelope refactor', () => {
    it('submits payload including historicalEngagement and returns parsed AnalysisResult', async () => {
      const mockResult = {
        id: '11111111-1111-1111-1111-111111111111',
        title: 'Test title',
        description: 'A long enough test description for analysis.',
        platform: 'linkedin',
        category: 'Educational',
        targetAudience: 'Professionals',
        hashtags: ['#test'],
        createdAt: '2026-12-10T00:00:00.000Z',
        viralityScore: 72.5,
        potentialLevel: 'high',
        hookStrength: 75,
        audienceRelevance: 70,
        novelty: 68,
        shareability: 80,
        emotionalAppeal: 65,
        trendAlignment: 60,
        strengths: ['Strong hook'],
        weaknesses: [],
        improvements: [],
        alternativeHooks: [],
        contentVariations: [],
        platformSuggestions: [],
        historicalDataUsed: true,
        historicalEngagement: { views: 5000, likes: 400 },
        isPrototype: true,
      };

      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ success: true, data: mockResult }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const res = await analyzeContent({
        title: 'Test title',
        description: 'A long enough test description for analysis.',
        platform: 'linkedin',
        category: 'Educational',
        targetAudience: 'Professionals',
        historicalEngagement: { views: 5000, likes: 400 },
      });

      expect(res.viralityScore).toBe(72.5);
      expect(res.historicalEngagement).toEqual({ views: 5000, likes: 400 });
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('maps 400 validation details into ApiError with fieldErrors', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue({
          ok: false,
          status: 400,
          json: async () => ({
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validation failed',
              details: [{ field: 'title', message: 'must NOT have fewer than 4 characters' }],
            },
          }),
        })
      );

      await expect(
        analyzeContent({
          title: 'abc',
          description: 'A long enough test description for analysis.',
          platform: 'x',
          category: 'Other',
          targetAudience: 'General Audience',
        })
      ).rejects.toMatchObject({
        name: 'ApiError',
        kind: 'validation',
        status: 400,
        fieldErrors: { title: 'must NOT have fewer than 4 characters' },
      });
    });

    it('maps network failure to ApiError unavailable', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));

      await expect(
        analyzeContent({
          title: 'Valid title',
          description: 'A long enough test description for analysis.',
          platform: 'x',
          category: 'Other',
          targetAudience: 'General Audience',
        })
      ).rejects.toBeInstanceOf(ApiError);
    });

    it('checkApiHealth returns true on 200 and false on network error', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
      expect(await checkApiHealth()).toBe(true);

      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('down')));
      expect(await checkApiHealth()).toBe(false);
    });
  });
});
