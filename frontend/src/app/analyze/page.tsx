'use client';

import { useState } from 'react';
import Header from '@/components/layout/Header';
import AnalysisForm, { type AnalysisFormValues } from '@/components/analyze/AnalysisForm';
import AnalysisResults from '@/components/analyze/AnalysisResults';
import { analyzeContent, ApiError, getApiBaseUrl } from '@/lib/api';
import { validateAnalysisInput } from '@/lib/scoring';
import { AnalysisResult, ContentPlatform } from '@/types';
import { Sparkles, ArrowLeft, AlertTriangle, WifiOff } from 'lucide-react';
import Link from 'next/link';

function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number.parseInt(trimmed, 10);
  return Number.isNaN(num) ? undefined : num;
}

function buildHistoricalEngagement(data: AnalysisFormValues) {
  const views = parseOptionalInt(data.historicalViews);
  const likes = parseOptionalInt(data.historicalLikes);
  const comments = parseOptionalInt(data.historicalComments);
  const shares = parseOptionalInt(data.historicalShares);
  if (
    views === undefined &&
    likes === undefined &&
    comments === undefined &&
    shares === undefined
  ) {
    return undefined;
  }
  return {
    ...(views !== undefined && { views }),
    ...(likes !== undefined && { likes }),
    ...(comments !== undefined && { comments }),
    ...(shares !== undefined && { shares }),
  };
}

export default function AnalyzePage() {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isApiUnavailable, setIsApiUnavailable] = useState(false);

  /**
   * Submit the form data to the backend analysis API.
   * Failures are always surfaced to the user — there is no silent fallback
   * to demo data.
   */
  const submitToApi = async (data: AnalysisFormValues): Promise<void> => {
    setIsSubmitting(true);
    setError(null);
    setIsApiUnavailable(false);

    // Client-side pre-validation (fast feedback before a network round trip)
    const validation = validateAnalysisInput({
      title: data.title,
      description: data.description,
      platform: data.platform as ContentPlatform,
      category: data.category,
      targetAudience: data.targetAudience,
    });

    if (!validation.valid) {
      setError(Object.values(validation.errors)[0]);
      setIsSubmitting(false);
      return;
    }

    const historicalEngagement = buildHistoricalEngagement(data);

    try {
      const analysisResult = await analyzeContent({
        title: data.title.trim(),
        description: data.description.trim(),
        platform: data.platform as ContentPlatform,
        category: data.category,
        targetAudience: data.targetAudience,
        hashtags: data.hashtags.trim() || undefined,
        creatorFollowerCount: parseOptionalInt(data.creatorFollowerCount),
        ...(historicalEngagement && { historicalEngagement }),
      });
      setResult(analysisResult);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setIsApiUnavailable(err.kind === 'unavailable' || err.kind === 'timeout');
      } else {
        setError('An unexpected error occurred. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegenerate = async (): Promise<void> => {
    if (!result) return;
    await submitToApi({
      title: result.title,
      description: result.description,
      platform: result.platform,
      category: result.category,
      targetAudience: result.targetAudience,
      hashtags: Array.isArray(result.hashtags) ? result.hashtags.join(', ') : result.hashtags,
      creatorFollowerCount:
        result.creatorFollowerCount !== undefined ? String(result.creatorFollowerCount) : '',
      historicalViews:
        result.historicalEngagement?.views !== undefined
          ? String(result.historicalEngagement.views)
          : '',
      historicalLikes:
        result.historicalEngagement?.likes !== undefined
          ? String(result.historicalEngagement.likes)
          : '',
      historicalComments:
        result.historicalEngagement?.comments !== undefined
          ? String(result.historicalEngagement.comments)
          : '',
      historicalShares:
        result.historicalEngagement?.shares !== undefined
          ? String(result.historicalEngagement.shares)
          : '',
    });
  };

  return (
    <div className="max-w-4xl mx-auto">
      <Header
        title="Content Virality Analyzer"
        description="Analyze your content idea and get a detailed virality potential assessment with actionable improvements."
      >
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-gray-400 hover:text-white transition-colors flex items-center gap-1 text-sm"
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>
        </div>
      </Header>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-start gap-3">
          {isApiUnavailable ? (
            <WifiOff size={20} className="flex-shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle size={20} className="flex-shrink-0 mt-0.5" />
          )}
          <div>
            <p className="leading-relaxed">{error}</p>
            {isApiUnavailable && (
              <p className="text-sm text-red-300/80 mt-2 leading-relaxed">
                The analysis service could not be reached. Start the backend server
                (run <code className="bg-red-500/10 px-1.5 py-0.5 rounded">npm run dev</code> in the{' '}
                <code className="bg-red-500/10 px-1.5 py-0.5 rounded">backend/</code> directory)
                and make sure <code className="bg-red-500/10 px-1.5 py-0.5 rounded">NEXT_PUBLIC_API_URL</code>{' '}
                points to it (currently {getApiBaseUrl()}).
              </p>
            )}
          </div>
        </div>
      )}

      {/* Form Section */}
      {!result ? (
        <div className="card">
          <div className="mb-6">
            <h2 className="text-xl font-semibold text-white mb-2">
              Enter Your Content Details
            </h2>
            <p className="text-sm text-gray-400">
              Fill in the fields below to get a virality assessment. All fields except hashtags and follower count are required.
            </p>
          </div>
          <AnalysisForm onSubmit={submitToApi} isSubmitting={isSubmitting} />
        </div>
      ) : (
        /* Results Section */
        <AnalysisResults
          result={result}
          onRegenerate={handleRegenerate}
          isRegenerating={isSubmitting}
        />
      )}

      {/* Empty state when no results */}
      {!result && (
        <div className="mt-8 text-center py-12">
          <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-navy-800 flex items-center justify-center">
            <Sparkles size={32} className="text-gray-600" />
          </div>
          <p className="text-gray-400">
            Enter a content idea above to see the virality analysis
          </p>
          <p className="text-sm text-gray-500 mt-1">
            Results will appear here with scores, strengths, weaknesses, and improvement suggestions
          </p>
        </div>
      )}
    </div>
  );
}
