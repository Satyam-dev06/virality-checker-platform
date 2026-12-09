'use client';

import { useState } from 'react';
import Header from '@/components/layout/Header';
import { generateStartupAnalysis } from '@/lib/demo-data';
import { StartupAnalysis } from '@/types';
import { cn, formatScore, getScoreColor, getScoreGradient } from '@/lib/utils';
import {
  Lightbulb,
  ArrowRight,
  AlertTriangle,
  CheckCircle,
  TrendingUp,
  Users,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
} from 'lucide-react';
import Link from 'next/link';

const BUSINESS_CATEGORIES = [
  'SaaS',
  'E-commerce',
  'Fintech',
  'HealthTech',
  'EdTech',
  'Marketplace',
  'Content Platform',
  'Social App',
  'AI/ML Product',
  'Hardware',
  'Other',
];

export default function StartupPage() {
  const [formData, setFormData] = useState({
    startupName: '',
    problemStatement: '',
    productDescription: '',
    targetMarket: '',
    usp: '',
    businessCategory: 'SaaS',
  });
  const [analysis, setAnalysis] = useState<StartupAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedItem, setCopiedItem] = useState<string | null>(null);

  const validate = () => {
    if (!formData.startupName.trim()) return 'Startup name is required';
    if (!formData.problemStatement.trim()) return 'Problem statement is required';
    if (!formData.productDescription.trim())
      return 'Product description is required';
    if (!formData.targetMarket.trim()) return 'Target market is required';
    return null;
  };

  const handleAnalyze = async () => {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    await new Promise((r) => setTimeout(r, 1000));

    const result = generateStartupAnalysis({
      startupName: formData.startupName,
      problemStatement: formData.problemStatement,
      productDescription: formData.productDescription,
      targetMarket: formData.targetMarket,
      usp: formData.usp,
      businessCategory: formData.businessCategory,
    });

    setAnalysis(result);
    setIsAnalyzing(false);
  };

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedItem(text);
    setTimeout(() => setCopiedItem(null), 2000);
  };

  const scores = analysis
    ? [
        { label: 'Problem Clarity', score: analysis.problemClarity },
        { label: 'Target Audience Fit', score: analysis.targetAudienceScore },
        { label: 'Differentiation', score: analysis.differentiation },
        { label: 'Social Sharing Potential', score: analysis.socialSharingPotential },
        {
          label: 'Content Marketing Opportunities',
          score: analysis.contentMarketingOpportunities,
        },
      ]
    : [];

  return (
    <div className="max-w-5xl mx-auto">
      <Header
        title="Startup Idea Analyzer"
        description="Analyze your startup idea for problem clarity, differentiation, and social sharing potential. Note: social virality potential is separate from business viability."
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
        {/* Form */}
        <div className="lg:col-span-1">
          <div className="card sticky top-8">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Lightbulb size={20} className="text-accent-purple" />
              Analyze Your Idea
            </h3>

            <div className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                  {error}
                </div>
              )}

              <div>
                <label className="label">Startup Name</label>
                <input
                  type="text"
                  value={formData.startupName}
                  onChange={(e) =>
                    setFormData({ ...formData, startupName: e.target.value })
                  }
                  placeholder="e.g., FlowState"
                  className="input-field"
                />
              </div>

              <div>
                <label className="label">Problem Statement</label>
                <textarea
                  value={formData.problemStatement}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      problemStatement: e.target.value,
                    })
                  }
                  placeholder="What problem does your product solve?"
                  className="input-field min-h-[80px] resize-y"
                  rows={3}
                />
              </div>

              <div>
                <label className="label">Product Description</label>
                <textarea
                  value={formData.productDescription}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      productDescription: e.target.value,
                    })
                  }
                  placeholder="How does your product solve this problem?"
                  className="input-field min-h-[80px] resize-y"
                  rows={3}
                />
              </div>

              <div>
                <label className="label">Target Market</label>
                <input
                  type="text"
                  value={formData.targetMarket}
                  onChange={(e) =>
                    setFormData({ ...formData, targetMarket: e.target.value })
                  }
                  placeholder="e.g., Small business owners, Gen Z consumers..."
                  className="input-field"
                />
              </div>

              <div>
                <label className="label">Unique Selling Proposition</label>
                <input
                  type="text"
                  value={formData.usp}
                  onChange={(e) =>
                    setFormData({ ...formData, usp: e.target.value })
                  }
                  placeholder="What makes you different?"
                  className="input-field"
                />
              </div>

              <div>
                <label className="label">Business Category</label>
                <select
                  value={formData.businessCategory}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      businessCategory: e.target.value,
                    })
                  }
                  className="input-field"
                >
                  {BUSINESS_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {isAnalyzing ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles size={18} />
                    Analyze Idea
                  </>
                )}
              </button>

              <p className="text-xs text-gray-500 text-center">
                Scores are prototype estimates, not validated predictions.
              </p>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="lg:col-span-2">
          {!analysis ? (
            <div className="card text-center py-16">
              <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-navy-800 flex items-center justify-center">
                <Lightbulb size={32} className="text-gray-600" />
              </div>
              <h3 className="text-lg font-semibold text-white mb-2">
                Ready to Analyze Your Startup
              </h3>
              <p className="text-gray-400 max-w-md mx-auto">
                Fill in the business details on the left to get an analysis of your startup&apos;s problem clarity, differentiation, and social sharing potential.
              </p>
              <div className="mt-6 p-4 rounded-xl bg-navy-800 border border-navy-700 max-w-md mx-auto">
                <p className="text-xs text-gray-500 mb-2">Key distinctions</p>
                <ul className="text-xs text-gray-400 space-y-1">
                  <li className="flex items-center gap-2">
                    <Check size={12} className="text-green-400" />
                    Social virality potential ≠ business viability
                  </li>
                  <li className="flex items-center gap-2">
                    <Check size={12} className="text-green-400" />
                    Content marketing opportunities assessed separately
                  </li>
                  <li className="flex items-center gap-2">
                    <Check size={12} className="text-green-400" />
                    Risks and assumptions called out explicitly
                  </li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Prototype Notice */}
              <div className="p-4 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
                <div className="flex items-start gap-3">
                  <AlertTriangle size={18} className="text-yellow-400 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-sm text-yellow-400 font-medium">Prototype Estimate</p>
                    <p className="text-sm text-gray-400 mt-1 leading-relaxed">
                      This analysis uses heuristic demo scoring. Social-media virality potential is assessed separately from business viability.
                    </p>
                  </div>
                </div>
              </div>

              {/* Score Overview */}
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                {scores.map((s) => (
                  <div key={s.label} className="card p-4 text-center">
                    <p className="text-xs text-gray-500 mb-2">{s.label}</p>
                    <p
                      className={cn(
                        'text-2xl font-bold',
                        getScoreColor(s.score)
                      )}
                    >
                      {formatScore(s.score)}
                    </p>
                    <div className="w-full h-1.5 bg-navy-700 rounded-full mt-2 overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all',
                          getScoreGradient(s.score).replace('from-', 'bg-').replace('to-', '')
                        )}
                        style={{ width: `${s.score}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Detailed Results */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Strengths */}
                <div className="card">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <CheckCircle size={20} className="text-green-400" />
                    Strengths
                  </h3>
                  <ul className="space-y-2">
                    {analysis.strengths.map((s, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-gray-300"
                      >
                        <CheckCircle
                          size={16}
                          className="text-green-400 mt-0.5 flex-shrink-0"
                        />
                        <span className="text-sm">{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Weaknesses */}
                <div className="card">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <AlertTriangle size={20} className="text-red-400" />
                    Weaknesses
                  </h3>
                  <ul className="space-y-2">
                    {analysis.weaknesses.map((w, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-gray-300"
                      >
                        <AlertTriangle
                          size={16}
                          className="text-red-400 mt-0.5 flex-shrink-0"
                        />
                        <span className="text-sm">{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Risks */}
                <div className="card">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <AlertTriangle size={20} className="text-orange-400" />
                    Risks & Assumptions
                  </h3>
                  <ul className="space-y-2">
                    {analysis.risks.map((r, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-gray-300"
                      >
                        <AlertTriangle
                          size={16}
                          className="text-orange-400 mt-0.5 flex-shrink-0"
                        />
                        <span className="text-sm">{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Launch Strategies */}
                <div className="card">
                  <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                    <TrendingUp size={20} className="text-accent-cyan" />
                    Launch Strategies
                  </h3>
                  <ul className="space-y-2">
                    {analysis.launchStrategies.map((s, i) => (
                      <li
                        key={i}
                        className="flex items-start gap-2 text-gray-300"
                      >
                        <CheckCircle
                          size={16}
                          className="text-accent-cyan mt-0.5 flex-shrink-0"
                        />
                        <span className="text-sm">{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Copyable Details */}
              <div className="card">
                <h3 className="text-lg font-semibold text-white mb-4">
                  Idea Details
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Problem Statement</p>
                    <p className="text-sm text-gray-300 bg-navy-800 p-3 rounded-xl border border-navy-700">
                      {analysis.problemStatement}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Target Market</p>
                    <p className="text-sm text-gray-300 bg-navy-800 p-3 rounded-xl border border-navy-700">
                      {analysis.targetMarket}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">USP</p>
                    <p className="text-sm text-gray-300 bg-navy-800 p-3 rounded-xl border border-navy-700">
                      {analysis.usp || 'Not provided'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Category</p>
                    <p className="text-sm text-gray-300 bg-navy-800 p-3 rounded-xl border border-navy-700 capitalize">
                      {analysis.businessCategory}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
