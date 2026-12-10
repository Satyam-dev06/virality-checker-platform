import { describe, it, expect, vi, afterEach } from 'vitest';
import { analyzeContent, ApiError, checkApiHealth } from '@/lib/api';
import {
  MAX_ENGAGEMENT_METRIC,
  buildAnalyzePayload,
  buildHistoricalEngagement,
  parseOptionalInt,
  validateAnalyzeForm,
  type AnalysisFormValues,
} from '@/lib/analyze-input';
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

  describe('analyze form optional numeric parsing & serialization', () => {
    const baseFormValues: AnalysisFormValues = {
      title: '5 AI Tools That Save Hours',
      description: 'A detailed breakdown of five practical AI workflows for creators.',
      platform: 'linkedin',
      category: 'Productivity',
      targetAudience: 'Professionals',
      hashtags: '#ai, #productivity',
      creatorFollowerCount: '',
      historicalViews: '',
      historicalLikes: '',
      historicalComments: '',
      historicalShares: '',
    };

    it('parses normal non-negative integer inputs accurately', () => {
      expect(parseOptionalInt('0')).toBe(0);
      expect(parseOptionalInt('50000')).toBe(50000);
      expect(parseOptionalInt('  42  ')).toBe(42);
    });

    it('preserves accepted scientific notation such as 1e3 instead of truncating', () => {
      expect(parseOptionalInt('1e3')).toBe(1000);
      expect(parseOptionalInt('2.5e3')).toBe(2500);
      expect(parseOptionalInt('1E4')).toBe(10000);
    });

    it('rejects invalid decimal, negative, and non-numeric inputs', () => {
      expect(parseOptionalInt('12.5')).toBeUndefined();
      expect(parseOptionalInt('1.5e0')).toBeUndefined();
      expect(parseOptionalInt('12abc')).toBeUndefined();
      expect(parseOptionalInt('-10')).toBeUndefined();
      expect(parseOptionalInt('Infinity')).toBeUndefined();

      const invalidFollower = validateAnalyzeForm({
        ...baseFormValues,
        creatorFollowerCount: '12.5',
      });
      expect(invalidFollower.valid).toBe(false);
      expect(invalidFollower.errors.creatorFollowerCount).toBeDefined();

      const invalidViews = validateAnalyzeForm({
        ...baseFormValues,
        historicalViews: '99.9',
      });
      expect(invalidViews.valid).toBe(false);
      expect(invalidViews.errors.historicalViews).toBeDefined();

      expect(() =>
        buildAnalyzePayload({ ...baseFormValues, creatorFollowerCount: '12.5' })
      ).toThrow();
      expect(() =>
        buildHistoricalEngagement({
          historicalViews: '12.5',
          historicalLikes: '',
          historicalComments: '',
          historicalShares: '',
        })
      ).toThrow();
    });

    it('returns undefined and omits empty optional inputs when serializing', () => {
      expect(parseOptionalInt('')).toBeUndefined();
      expect(parseOptionalInt('   ')).toBeUndefined();

      expect(
        buildHistoricalEngagement({
          historicalViews: '',
          historicalLikes: '  ',
          historicalComments: '',
          historicalShares: '',
        })
      ).toBeUndefined();

      const payload = buildAnalyzePayload({
        ...baseFormValues,
        hashtags: '   ',
        creatorFollowerCount: '',
        historicalViews: '',
        historicalLikes: '',
        historicalComments: '',
        historicalShares: '',
      });
      expect(payload).toEqual({
        title: '5 AI Tools That Save Hours',
        description: 'A detailed breakdown of five practical AI workflows for creators.',
        platform: 'linkedin',
        category: 'Productivity',
        targetAudience: 'Professionals',
      });
      expect('creatorFollowerCount' in payload).toBe(false);
      expect('historicalEngagement' in payload).toBe(false);
    });

    it('serializes follower count and historical engagement metrics accurately', async () => {
      const payload = buildAnalyzePayload({
        ...baseFormValues,
        creatorFollowerCount: '1e3',
        historicalViews: '1e3',
        historicalLikes: '250',
        historicalComments: '0',
        historicalShares: '  ',
      });

      expect(payload.creatorFollowerCount).toBe(1000);
      expect(payload.historicalEngagement).toEqual({
        views: 1000,
        likes: 250,
        comments: 0,
      });

      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            id: '22222222-2222-2222-2222-222222222222',
            title: payload.title,
            description: payload.description,
            platform: payload.platform,
            category: payload.category,
            targetAudience: payload.targetAudience,
            hashtags: ['#ai', '#productivity'],
            creatorFollowerCount: 1000,
            createdAt: '2026-12-10T00:00:00.000Z',
            viralityScore: 70,
            potentialLevel: 'high',
            hookStrength: 70,
            audienceRelevance: 70,
            novelty: 70,
            shareability: 70,
            emotionalAppeal: 70,
            trendAlignment: 70,
            strengths: ['Good'],
            weaknesses: [],
            improvements: [],
            alternativeHooks: [],
            contentVariations: [],
            platformSuggestions: [],
            historicalDataUsed: true,
            historicalEngagement: { views: 1000, likes: 250, comments: 0 },
            isPrototype: true,
          },
        }),
      });
      vi.stubGlobal('fetch', fetchMock);

      const response = await analyzeContent(payload);
      const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
      expect(typeof init?.body).toBe('string');
      const sentBody = JSON.parse(init?.body as string);
      expect(sentBody.creatorFollowerCount).toBe(1000);
      expect(sentBody.historicalEngagement).toEqual({
        views: 1000,
        likes: 250,
        comments: 0,
      });
      expect(response.creatorFollowerCount).toBe(1000);
      expect(response.historicalEngagement).toEqual({
        views: 1000,
        likes: 250,
        comments: 0,
      });
    });

    it('enforces historical engagement boundaries (0, 1e12 max, max+1, negative, decimal, unsafe JS integer)', async () => {
      // Zero and chosen maximum (1_000_000_000_000) accepted and serialized cleanly
      const maxPayload = buildAnalyzePayload({
        ...baseFormValues,
        historicalViews: String(MAX_ENGAGEMENT_METRIC),
        historicalLikes: '1e12',
        historicalComments: '0',
        historicalShares: '5000000000',
      });
      expect(maxPayload.historicalEngagement).toEqual({
        views: MAX_ENGAGEMENT_METRIC,
        likes: MAX_ENGAGEMENT_METRIC,
        comments: 0,
        shares: 5_000_000_000,
      });

      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          success: true,
          data: {
            id: '33333333-3333-3333-3333-333333333333',
            title: maxPayload.title,
            description: maxPayload.description,
            platform: maxPayload.platform,
            category: maxPayload.category,
            targetAudience: maxPayload.targetAudience,
            hashtags: [],
            createdAt: '2026-12-10T00:00:00.000Z',
            viralityScore: 70,
            potentialLevel: 'high',
            hookStrength: 70,
            audienceRelevance: 70,
            novelty: 70,
            shareability: 70,
            emotionalAppeal: 70,
            trendAlignment: 70,
            strengths: ['Good'],
            weaknesses: [],
            improvements: [],
            alternativeHooks: [],
            contentVariations: [],
            platformSuggestions: [],
            historicalDataUsed: true,
            historicalEngagement: maxPayload.historicalEngagement,
            isPrototype: true,
          },
        }),
      });
      vi.stubGlobal('fetch', fetchMock);
      await analyzeContent(maxPayload);
      const sent = JSON.parse((fetchMock.mock.calls[0]?.[1] as RequestInit).body as string);
      expect(sent.historicalEngagement).toEqual({
        views: 1_000_000_000_000,
        likes: 1_000_000_000_000,
        comments: 0,
        shares: 5_000_000_000,
      });

      // One above max (1_000_000_000_001) rejected consistently
      const overMax = String(MAX_ENGAGEMENT_METRIC + 1);
      expect(validateAnalyzeForm({ ...baseFormValues, historicalViews: overMax }).valid).toBe(false);
      expect(() => buildAnalyzePayload({ ...baseFormValues, historicalViews: overMax })).toThrow();
      expect(() =>
        buildHistoricalEngagement({
          historicalViews: overMax,
          historicalLikes: '',
          historicalComments: '',
          historicalShares: '',
        })
      ).toThrow();

      // Unsafe JS integers (> Number.MAX_SAFE_INTEGER) rejected
      for (const unsafe of ['9007199254740992', '1e20']) {
        expect(parseOptionalInt(unsafe)).toBeUndefined();
        expect(validateAnalyzeForm({ ...baseFormValues, historicalLikes: unsafe }).valid).toBe(false);
        expect(() => buildAnalyzePayload({ ...baseFormValues, historicalLikes: unsafe })).toThrow();
        expect(() =>
          buildHistoricalEngagement({
            historicalViews: '',
            historicalLikes: unsafe,
            historicalComments: '',
            historicalShares: '',
          })
        ).toThrow();
      }
    });
  });
});
