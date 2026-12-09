'use client';

import { useState } from 'react';
import Header from '@/components/layout/Header';
import { generateContentIdeas } from '@/lib/demo-data';
import { ContentIdea, ContentPlatform } from '@/types';
import { cn, formatScore, getScoreColor, getScoreGradient } from '@/lib/utils';
import {
  Lightbulb,
  ArrowRight,
  Sparkles,
  Copy,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { PLATFORMS, CONTENT_CATEGORIES, TARGET_AUDIENCES } from '@/types';
import { useEffect } from 'react';

export default function IdeasPage() {
  const router = useRouter();
  const [niche, setNiche] = useState('');
  const [audience, setAudience] = useState('Gen Z (18-24)');
  const [platform, setPlatform] = useState<ContentPlatform>('instagram-reels');
  const [ideas, setIdeas] = useState<ContentIdea[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleGenerate = async () => {
    if (!niche.trim()) {
      setError('Please enter a niche or topic');
      return;
    }

    setIsGenerating(true);
    setError(null);

    await new Promise((r) => setTimeout(r, 800));

    const generated = generateContentIdeas({
      niche: niche.trim(),
      targetAudience: audience,
      platform,
    });

    setIdeas(generated);
    setIsGenerating(false);
  };

  const copyHook = async (idea: ContentIdea) => {
    await navigator.clipboard.writeText(idea.hook);
    setCopiedId(idea.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="max-w-5xl mx-auto">
      <Header
        title="Content Idea Generator"
        description="Generate 10 attention-grabbing content ideas with hooks, formats, and estimated potential scores for your niche."
      >
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-gray-400 hover:text-white transition-colors flex items-center gap-1 text-sm"
          >
            <ArrowRight size={16} className="rotate-180" />
            Back to Dashboard
          </Link>
        </div>
      </Header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Input Panel */}
        <div className="lg:col-span-1">
          <div className="card sticky top-8">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Lightbulb size={20} className="text-accent-purple" />
              Generate Ideas
            </h3>

            {/* Prototype Notice */}
            <div className="mb-4 p-3 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
              <div className="flex items-start gap-2">
                <AlertTriangle size={16} className="text-yellow-400 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-yellow-400/80 leading-relaxed">
                  Estimated scores are heuristic demo estimates, not empirically validated predictions.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="label">Your Niche or Topic</label>
                <input
                  type="text"
                  value={niche}
                  onChange={(e) => setNiche(e.target.value)}
                  placeholder="e.g., AI productivity, fitness, cooking..."
                  className="input-field"
                  onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                />
              </div>

              <div>
                <label className="label">Target Audience</label>
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="input-field"
                >
                  {TARGET_AUDIENCES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="label">Target Platform</label>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as ContentPlatform)}
                  className="input-field"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleGenerate}
                disabled={isGenerating}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {isGenerating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles size={18} />
                    Generate 10 Ideas
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-2">
          {error && (
            <div className="mb-4 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 flex items-start gap-3">
              <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {ideas.length === 0 ? (
            <div className="card text-center py-16">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-navy-800 flex items-center justify-center">
                <Lightbulb size={32} className="text-gray-600" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Ready to Generate Ideas
              </h3>
              <p className="text-gray-400 max-w-md mx-auto">
                Enter a niche above and we&apos;ll generate 10 content ideas with hooks, formats, and estimated potential scores.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {[
                  'AI Tools & Productivity',
                  'Fitness & Wellness',
                  'Personal Finance',
                  'Content Creation',
                  'Remote Work',
                ].map((example) => (
                  <button
                    key={example}
                    onClick={() => {
                      setNiche(example.toLowerCase());
                    }}
                    className="px-3 py-1.5 text-xs rounded-full bg-navy-800 text-gray-400 border border-navy-700 hover:border-accent-purple/50 hover:text-white transition-colors"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {ideas.map((idea, index) => (
                <div
                  key={idea.id}
                  className={cn(
                    'card p-5 transition-all hover:border-accent-purple/30',
                    index === 0 && 'border-accent-purple/40'
                  )}
                >
                  <div className="flex items-start gap-4">
                    {/* Rank */}
                    <div
                      className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0',
                        index === 0
                          ? 'bg-accent-purple/20 text-accent-purple border border-accent-purple/30'
                          : 'bg-navy-800 text-gray-500 border border-navy-700'
                      )}
                    >
                      #{index + 1}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <h4 className="text-white font-medium">{idea.title}</h4>
                          <p className="text-sm text-gray-400 mt-1 leading-relaxed">
                            {idea.hook}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <button
                            onClick={() => copyHook(idea)}
                            className="p-1.5 rounded-lg hover:bg-accent-purple/10 text-gray-500 hover:text-accent-purple transition-colors"
                            title="Copy hook"
                          >
                            {copiedId === idea.id ? (
                              <CheckCircle size={16} className="text-green-400" />
                            ) : (
                              <Copy size={16} />
                            )}
                          </button>
                          <span
                            className={cn(
                              'text-sm font-semibold',
                              getScoreColor(idea.estimatedScore)
                            )}
                          >
                            {formatScore(idea.estimatedScore)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 mb-3">
                        <span className="badge bg-navy-800 text-gray-400 border-navy-700 text-xs">
                          {idea.format}
                        </span>
                        <span className="badge bg-navy-800 text-gray-400 border-navy-700 text-xs">
                          {idea.targetAudience}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3 pt-3 border-t border-navy-700">
                        <div>
                          <p className="text-xs text-gray-500 mb-1">Why it could work</p>
                          <p className="text-sm text-gray-300 leading-relaxed">
                            {idea.reason}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500 mb-1">Call to action</p>
                          <p className="text-sm text-gray-300 leading-relaxed">
                            {idea.callToAction}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
