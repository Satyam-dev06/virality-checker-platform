'use client';

import { AnalysisResult } from '@/types';
import ScoreRing from '@/components/ui/ScoreRing';
import ScoreBar from '@/components/ui/ScoreBar';
import PrototypeBadge from '@/components/shared/PrototypeBadge';
import { cn, getPotentialLabel, getPotentialColor, formatScore, getScoreColor } from '@/lib/utils';
import {
  Sparkles,
  TrendingUp,
  Heart,
  Share2,
  Lightbulb,
  Target,
  ThumbsUp,
  AlertTriangle,
  CheckCircle,
  ArrowRight,
  RefreshCw,
  Copy,
} from 'lucide-react';
import { useState, useCallback } from 'react';

interface AnalysisResultsProps {
  result: AnalysisResult | null;
  onRegenerate?: () => void;
  isRegenerating?: boolean;
}

export default function AnalysisResults({
  result,
  onRegenerate,
  isRegenerating = false,
}: AnalysisResultsProps) {
  const [copiedHook, setCopiedHook] = useState<number | null>(null);

  const copyToClipboard = useCallback((text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedHook(index);
    setTimeout(() => setCopiedHook(null), 2000);
  }, []);

  if (!result) return null;

  const regenerateButton = onRegenerate ? (
    <button
      type="button"
      onClick={onRegenerate}
      disabled={isRegenerating}
      className="btn-secondary flex items-center justify-center gap-2 text-sm py-2 px-4 flex-shrink-0 disabled:opacity-50"
    >
      <RefreshCw size={16} className={cn(isRegenerating && 'animate-spin')} />
      {isRegenerating ? 'Re-running…' : 'Re-run Analysis'}
    </button>
  ) : null;

  return (
    <div className="space-y-6">
      {/* Prototype Notice & Actions */}
      {result.isPrototype ? (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-4 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
          <div className="flex items-start gap-3">
            <AlertTriangle size={20} className="text-yellow-400 flex-shrink-0 mt-0.5" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm text-yellow-400 font-medium">Prototype Estimate</p>
                <PrototypeBadge />
              </div>
              <p className="text-sm text-gray-400 mt-1 leading-relaxed">
                This analysis uses heuristic demo scoring. A trained ML model is not yet available.
                Scores are illustrative estimates, not validated predictions.
              </p>
            </div>
          </div>
          {regenerateButton}
        </div>
      ) : regenerateButton ? (
        <div className="flex justify-end">{regenerateButton}</div>
      ) : null}

      {/* Main Score Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Score Ring */}
        <div className="card flex flex-col items-center justify-center">
          <div className="relative">
            <ScoreRing
              score={result.viralityScore}
              size={160}
              strokeWidth={10}
              label="Virality Score"
              animateProp={true}
            />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="p-3 rounded-full bg-navy-900/80 backdrop-blur-sm">
                <Sparkles size={28} className={cn(
                  'text-white',
                  result.viralityScore >= 70 ? 'text-green-400' : result.viralityScore >= 40 ? 'text-yellow-400' : 'text-red-400'
                )} />
              </div>
            </div>
          </div>
          <div className="mt-6 text-center">
            <span className={cn('badge', getPotentialColor(result.potentialLevel))}>
              {getPotentialLabel(result.potentialLevel)}
            </span>
          </div>
        </div>

        {/* Score Breakdown */}
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-5 flex items-center gap-2">
            <TrendingUp size={20} className="text-accent-purple" />
            Score Breakdown
          </h3>
          <div className="space-y-4">
            <ScoreBar label="Hook Strength" score={result.hookStrength} />
            <ScoreBar label="Audience Relevance" score={result.audienceRelevance} />
            <ScoreBar label="Novelty" score={result.novelty} />
            <ScoreBar label="Shareability" score={result.shareability} />
            <ScoreBar label="Emotional Appeal" score={result.emotionalAppeal} />
            <ScoreBar label="Trend Alignment" score={result.trendAlignment} />
          </div>

          {/* Quick Stats */}
          <div className="mt-6 pt-4 border-t border-navy-700 grid grid-cols-2 gap-3">
            <div className="text-center p-3 rounded-xl bg-navy-800">
              <Heart size={16} className="text-pink-400 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Hook</p>
              <p className={cn('text-sm font-semibold', getScoreColor(result.hookStrength))}>
                {formatScore(result.hookStrength)}
              </p>
            </div>
            <div className="text-center p-3 rounded-xl bg-navy-800">
              <Target size={16} className="text-blue-400 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Relevance</p>
              <p className={cn('text-sm font-semibold', getScoreColor(result.audienceRelevance))}>
                {formatScore(result.audienceRelevance)}
              </p>
            </div>
            <div className="text-center p-3 rounded-xl bg-navy-800">
              <Lightbulb size={16} className="text-yellow-400 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Novelty</p>
              <p className={cn('text-sm font-semibold', getScoreColor(result.novelty))}>
                {formatScore(result.novelty)}
              </p>
            </div>
            <div className="text-center p-3 rounded-xl bg-navy-800">
              <Share2 size={16} className="text-cyan-400 mx-auto mb-1" />
              <p className="text-xs text-gray-500">Shareable</p>
              <p className={cn('text-sm font-semibold', getScoreColor(result.shareability))}>
                {formatScore(result.shareability)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Strengths & Weaknesses */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Strengths */}
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <CheckCircle size={20} className="text-green-400" />
            Strengths
          </h3>
          <ul className="space-y-2">
            {result.strengths.map((strength, i) => (
              <li key={i} className="flex items-start gap-2 text-gray-300">
                <CheckCircle size={16} className="text-green-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm leading-relaxed">{strength}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Weaknesses */}
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <AlertTriangle size={20} className="text-red-400" />
            Weaknesses & Risks
          </h3>
          <ul className="space-y-2">
            {result.weaknesses.map((weakness, i) => (
              <li key={i} className="flex items-start gap-2 text-gray-300">
                <AlertTriangle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
                <span className="text-sm leading-relaxed">{weakness}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Improvement Suggestions */}
      <div className="card">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <ThumbsUp size={20} className="text-accent-purple" />
          Actionable Improvements
        </h3>
        <ul className="space-y-2">
          {result.improvements.map((improvement, i) => (
            <li key={i} className="flex items-start gap-3 text-gray-300">
              <div className="w-6 h-6 rounded-full bg-accent-purple/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <ArrowRight size={14} className="text-accent-purple" />
              </div>
              <span className="text-sm leading-relaxed">{improvement}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Alternative Hooks */}
      <div className="card">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <Sparkles size={20} className="text-accent-purple" />
          Alternative Hooks
        </h3>
        <div className="space-y-2">
          {result.alternativeHooks.map((hook, i) => (
            <div
              key={i}
              className="flex items-start gap-3 p-3 rounded-xl bg-navy-800 border border-navy-700 hover:border-accent-purple/30 transition-colors group"
            >
              <span className="text-sm font-medium text-gray-500 w-6 flex-shrink-0">#{i + 1}</span>
              <div className="flex-1">
                <p className="text-sm text-gray-200 leading-relaxed">{hook}</p>
                <button
                  onClick={() => copyToClipboard(hook, i)}
                  className="flex items-center gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity text-xs text-gray-500 hover:text-accent-purple"
                >
                  {copiedHook === i ? (
                    <>
                      <CheckCircle size={12} className="text-green-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      Copy hook
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Content Variations */}
      <div className="card">
        <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
          <RefreshCw size={20} className="text-accent-cyan" />
          Content Variations
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {result.contentVariations.map((variation, i) => (
            <div
              key={i}
              className="p-4 rounded-xl bg-navy-800 border border-navy-700"
            >
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-medium text-gray-500">Variation {i + 1}</span>
                <div className="flex-1 h-px bg-navy-700" />
              </div>
              <p className="text-sm text-gray-300 leading-relaxed">{variation}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Platform-Specific Suggestions */}
      {result.platformSuggestions.length > 0 && (
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Sparkles size={20} className="text-accent-purple" />
            Platform-Specific Suggestions
          </h3>
          <ul className="space-y-2">
            {result.platformSuggestions.map((suggestion, i) => (
              <li key={i} className="flex items-start gap-3 text-gray-300">
                <div className="w-6 h-6 rounded-full bg-accent-cyan/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <ArrowRight size={14} className="text-accent-cyan" />
                </div>
                <span className="text-sm leading-relaxed">{suggestion}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Historical Data Notice */}
      {result.historicalDataUsed ? (
        <div className="p-4 rounded-xl bg-green-500/5 border border-green-500/20">
          <p className="text-sm text-green-400 font-medium">Historical Engagement Included</p>
          <p className="text-sm text-gray-400 mt-1 leading-relaxed">
            Shareability scoring factored in your provided historical engagement metrics
            {result.historicalEngagement && (
              <>
                {result.historicalEngagement.views !== undefined && ` (Views: ${result.historicalEngagement.views.toLocaleString()}`}
                {result.historicalEngagement.likes !== undefined && `, Likes: ${result.historicalEngagement.likes.toLocaleString()}`}
                {result.historicalEngagement.comments !== undefined && `, Comments: ${result.historicalEngagement.comments.toLocaleString()}`}
                {result.historicalEngagement.shares !== undefined && `, Shares: ${result.historicalEngagement.shares.toLocaleString()}`}
                {result.historicalEngagement.views !== undefined && ')'}
              </>
            )}
            .
          </p>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-blue-500/5 border border-blue-500/20">
          <p className="text-sm text-blue-400/80 leading-relaxed">
            <strong className="text-blue-400">Note:</strong> No historical engagement data was provided.
            Scores are based on content analysis alone. If you have past performance data (views, likes, comments, shares),
            including it would improve the accuracy of the shareability assessment.
          </p>
        </div>
      )}
    </div>
  );
}
