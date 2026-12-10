'use client';

import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import StatCard from '@/components/ui/StatCard';
import PlatformBreakdownChart from '@/components/dashboard/PlatformBreakdownChart';
import ScoreDistributionChart from '@/components/dashboard/ScoreDistributionChart';
import { AnalysisResult, TrendTopic, ContentPlatform } from '@/types';
import { Zap, TrendingUp, Lightbulb, History, ArrowRight, Sparkles, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { cn, formatNumber } from '@/lib/utils';

// Demo data for the dashboard
const DEMO_ANALYSES: AnalysisResult[] = [
  {
    id: '1',
    title: '5 AI Tools That Will Transform Your Workflow in 2026',
    description: 'A quick comparison video showcasing the top AI productivity tools for creators and developers.',
    platform: 'youtube-shorts' as ContentPlatform,
    category: 'Tech & Innovation',
    targetAudience: 'Professionals',
    hashtags: '#AI #productivity #tech',
    creatorFollowerCount: 50000,
    createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
    viralityScore: 82.4,
    potentialLevel: 'high',
    hookStrength: 78.2,
    audienceRelevance: 85.0,
    novelty: 72.5,
    shareability: 88.1,
    emotionalAppeal: 65.3,
    trendAlignment: 91.2,
    strengths: [
      'Strong attention-grabbing hook',
      'High relevance to target audience',
      'Good shareability potential',
      'Aligns with current trends',
      'Overall high virality potential',
    ],
    weaknesses: [],
    improvements: [
      'Refine the opening line to capture attention in the first 3 seconds',
      'Research current trending formats on YouTube Shorts',
    ],
    alternativeHooks: [
      "I spent 30 days testing these AI tools — here's the winner",
      "The AI tool nobody's talking about (yet)",
      "Stop wasting time on manual work. Try this instead.",
    ],
    contentVariations: [
      'Short-form comparison with quick cuts and visual demos',
      'Story-driven: How these tools saved me 10 hours a week',
    ],
    platformSuggestions: [],
    historicalDataUsed: false,
    isPrototype: true,
  },
  {
    id: '2',
    title: 'The Truth About Remote Work Nobody Talks About',
    description: 'A candid take on the challenges and benefits of remote work based on real experience.',
    platform: 'linkedin' as ContentPlatform,
    category: 'Productivity',
    targetAudience: 'Professionals',
    hashtags: '#remotework #career #productivity',
    creatorFollowerCount: 12000,
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
    viralityScore: 61.8,
    potentialLevel: 'medium',
    hookStrength: 55.4,
    audienceRelevance: 72.1,
    novelty: 68.9,
    shareability: 52.3,
    emotionalAppeal: 78.4,
    trendAlignment: 44.2,
    strengths: [
      'High relevance to target audience',
      'Novel angle or perspective',
      'Resonates emotionally with viewers',
    ],
    weaknesses: ['Shareability could be improved', 'Trend alignment is limited'],
    improvements: [
      'Include elements designed to be shared (relatable moments, useful tips)',
      'Research current trending formats and topics on LinkedIn',
    ],
    alternativeHooks: [
      'What 3 years of remote work actually taught me',
      "The remote work myth that's holding you back",
      'Why I quit the office — and why I might go back',
    ],
    contentVariations: [
      'Personal story format with lessons learned',
      'List-based: 5 hard truths about remote work',
    ],
    platformSuggestions: [],
    historicalDataUsed: false,
    isPrototype: true,
  },
  {
    id: '3',
    title: 'Quick 10-Minute Morning Routine for Creators',
    description: 'A fast morning routine designed to boost creativity and productivity for content creators.',
    platform: 'instagram-reels' as ContentPlatform,
    category: 'Health & Wellness',
    targetAudience: 'Gen Z (18-24)',
    hashtags: '#morningroutine #productivity #creator',
    creatorFollowerCount: 8000,
    createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    viralityScore: 45.2,
    potentialLevel: 'medium',
    hookStrength: 48.7,
    audienceRelevance: 62.3,
    novelty: 35.8,
    shareability: 42.1,
    emotionalAppeal: 55.6,
    trendAlignment: 58.9,
    strengths: ['High relevance to target audience'],
    weaknesses: [
      'Hook could be more attention-grabbing',
      'Content angle could be more distinctive',
      'Shareability could be improved',
    ],
    improvements: [
      'Refine the opening line to capture attention in the first 3 seconds',
      'Add a unique twist or unexpected angle',
      'Include elements designed to be shared',
    ],
    alternativeHooks: [
      'This 10-minute routine changed my creative output',
      'Morning routine for people who hate morning routines',
      'What I do before 7am to stay productive',
    ],
    contentVariations: [
      'Quick cut montage showing each step visually',
      'Voiceover walkthrough with text overlays',
    ],
    platformSuggestions: [],
    historicalDataUsed: false,
    isPrototype: true,
  },
];

const DEMO_TRENDS: TrendTopic[] = [
  {
    id: 't1',
    name: 'Micro-Learning Moments',
    category: 'Education',
    growthRate: 45.2,
    audienceRelevance: 82.0,
    competition: 'medium',
    relatedContentIdeas: [
      'How to learn any skill in 60 seconds',
      'The micro-learning trend explained',
    ],
    opportunities: [
      'Low barrier to entry',
      'High shareability potential',
    ],
    isMockData: true,
  },
  {
    id: 't2',
    name: 'Behind-the-Scenes Authenticity',
    category: 'Lifestyle',
    growthRate: 38.7,
    audienceRelevance: 75.0,
    competition: 'high',
    relatedContentIdeas: [
      'Real behind-the-scenes of content creation',
      'The unfiltered creator journey',
    ],
    opportunities: [
      'High engagement potential',
      'Builds audience trust',
    ],
    isMockData: true,
  },
  {
    id: 't3',
    name: 'AI-Assisted Productivity',
    category: 'Tech & Innovation',
    growthRate: 62.3,
    audienceRelevance: 88.0,
    competition: 'medium',
    relatedContentIdeas: [
      'My AI workflow for content creation',
      'How AI saves me 10 hours a week',
    ],
    opportunities: [
      'High interest, growing search volume',
      'Cross-platform appeal',
    ],
    isMockData: true,
  },
];

const PLATFORM_BREAKDOWN = [
  { platform: 'instagram-reels' as ContentPlatform, count: 12, averageScore: 64.2 },
  { platform: 'youtube-shorts' as ContentPlatform, count: 8, averageScore: 71.5 },
  { platform: 'linkedin' as ContentPlatform, count: 5, averageScore: 58.3 },
  { platform: 'x' as ContentPlatform, count: 3, averageScore: 45.8 },
];

export default function DashboardPage() {
  const [analyses] = useState<AnalysisResult[]>(DEMO_ANALYSES);
  const [trends] = useState<TrendTopic[]>(DEMO_TRENDS);

  const totalAnalyses = analyses.length;
  const averageScore =
    analyses.reduce((sum, a) => sum + a.viralityScore, 0) / totalAnalyses;
  const highPotential = analyses.filter((a) => a.potentialLevel === 'high').length;
  const mediumCount = analyses.filter((a) => a.potentialLevel === 'medium').length;
  const lowCount = analyses.filter((a) => a.potentialLevel === 'low').length;

  return (
    <div className="space-y-8">
      <Header
        title="Dashboard"
        description="Overview of your content virality analyses and trend insights. All scores shown are prototype estimates."
      >
        <Link
          href="/analyze"
          className="btn-primary flex items-center gap-2 text-sm py-2.5 px-5"
        >
          <Sparkles size={18} />
          Analyze New Content
          <ArrowRight size={16} />
        </Link>
      </Header>

      {/* Prototype / Demo Data Notice */}
      <div className="p-4 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
        <div className="flex items-start gap-3">
          <AlertTriangle size={18} className="text-yellow-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm text-yellow-400 font-medium">Demo Dashboard Preview</p>
            <p className="text-sm text-gray-400 mt-1 leading-relaxed">
              The summary charts and sample items below use static demo data for preview. Visit{' '}
              <Link href="/history" className="text-accent-purple hover:underline">
                Analysis History
              </Link>{' '}
              to view your persisted analyses.
            </p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Analyses"
          value={totalAnalyses}
          icon={History}
          iconColor="text-blue-400"
          trend={{ value: 12, label: 'vs last month' }}
        />
        <StatCard
          label="Avg Virality Score"
          value={averageScore.toFixed(1)}
          icon={TrendingUp}
          iconColor="text-green-400"
          trend={{ value: 8, label: 'vs last month' }}
        />
        <StatCard
          label="High Potential Ideas"
          value={highPotential}
          icon={Zap}
          iconColor="text-yellow-400"
        />
        <StatCard
          label="Trending Topics"
          value={trends.length}
          icon={Sparkles}
          iconColor="text-purple-400"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <PlatformBreakdownChart data={PLATFORM_BREAKDOWN} />
        <ScoreDistributionChart
          highCount={highPotential}
          mediumCount={mediumCount}
          lowCount={lowCount}
          total={totalAnalyses}
        />
      </div>

      {/* Two-column section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Analyses */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <History size={20} className="text-accent-purple" />
              Sample Analyses (Demo)
            </h3>
            <Link
              href="/history"
              className="text-sm text-accent-purple hover:text-accent-purple/80 flex items-center gap-1 transition-colors"
            >
              View persisted history
              <ArrowRight size={14} />
            </Link>
          </div>
          <div className="space-y-3">
            {analyses.slice(0, 3).map((analysis) => (
              <div
                key={analysis.id}
                className="flex items-center gap-3 p-3 rounded-xl bg-navy-800 border border-navy-700"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-white font-medium truncate">
                    {analysis.title}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {analysis.platform.replace('-', ' ').replace(/\b\w/g, (c) => c.toUpperCase())} •{' '}
                    {analysis.category}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className={cn('text-sm font-semibold', analysis.viralityScore >= 70 ? 'text-green-400' : analysis.viralityScore >= 40 ? 'text-yellow-400' : 'text-red-400')}>
                    {analysis.viralityScore.toFixed(1)}
                  </span>
                  <span className={cn(
                    'text-xs px-2 py-0.5 rounded-full capitalize',
                    analysis.potentialLevel === 'high'
                      ? 'bg-green-500/20 text-green-400'
                      : analysis.potentialLevel === 'medium'
                      ? 'bg-yellow-500/20 text-yellow-400'
                      : 'bg-red-500/20 text-red-400'
                  )}>
                    {analysis.potentialLevel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Trending Topics */}
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <TrendingUp size={20} className="text-accent-cyan" />
              Trending Topics
            </h3>
            <Link
              href="/trends"
              className="text-sm text-accent-purple hover:text-accent-purple/80 flex items-center gap-1 transition-colors"
            >
              Explore all
              <ArrowRight size={14} />
            </Link>
          </div>
          <div className="space-y-3">
            {trends.map((trend) => (
              <div
                key={trend.id}
                className="p-3 rounded-xl bg-navy-800 border border-navy-700 hover:border-accent-cyan/30 transition-all"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-white font-medium">{trend.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{trend.category}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-semibold text-green-400">
                      +{trend.growthRate}%
                    </span>
                    <p className="text-xs text-gray-500">growth</p>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-3 text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
                    Relevance: {trend.audienceRelevance}%
                  </span>
                  <span className={cn(
                    'px-2 py-0.5 rounded-full capitalize',
                    trend.competition === 'high'
                      ? 'bg-red-500/20 text-red-400'
                      : trend.competition === 'medium'
                      ? 'bg-yellow-500/20 text-yellow-400'
                      : 'bg-green-500/20 text-green-400'
                  )}>
                    {trend.competition} competition
                  </span>
                  {trend.isMockData && (
                    <span className="text-gray-600 ml-auto">mock</span>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 p-3 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
            <div className="flex items-start gap-2">
              <AlertTriangle size={16} className="text-yellow-400 mt-0.5 flex-shrink-0" />
              <p className="text-xs text-yellow-400/80 leading-relaxed">
                Trend data shown is mock data for demonstration. Live trend integration requires authorized API access.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Link href="/analyze" className="card card-hover text-center group">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-accent-purple to-accent-blue flex items-center justify-center">
            <Sparkles size={24} className="text-white" />
          </div>
          <h4 className="text-white font-medium text-sm">Analyze Content</h4>
          <p className="text-xs text-gray-500 mt-1">Check virality potential</p>
          <ArrowRight size={16} className="text-gray-600 group-hover:text-accent-purple ml-auto mt-2 transition-colors" />
        </Link>
        <Link href="/ideas" className="card card-hover text-center group">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-yellow-500 to-amber-500 flex items-center justify-center">
            <Lightbulb size={24} className="text-white" />
          </div>
          <h4 className="text-white font-medium text-sm">Content Ideas</h4>
          <p className="text-xs text-gray-500 mt-1">Generate 10 ideas</p>
          <ArrowRight size={16} className="text-gray-600 group-hover:text-yellow-500 ml-auto mt-2 transition-colors" />
        </Link>
        <Link href="/trends" className="card card-hover text-center group">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center">
            <TrendingUp size={24} className="text-white" />
          </div>
          <h4 className="text-white font-medium text-sm">Trend Intelligence</h4>
          <p className="text-xs text-gray-500 mt-1">Discover trends</p>
          <ArrowRight size={16} className="text-gray-600 group-hover:text-cyan-500 ml-auto mt-2 transition-colors" />
        </Link>
        <Link href="/startup" className="card card-hover text-center group">
          <div className="w-12 h-12 mx-auto mb-3 rounded-xl bg-gradient-to-br from-green-500 to-emerald-500 flex items-center justify-center">
            <Lightbulb size={24} className="text-white" />
          </div>
          <h4 className="text-white font-medium text-sm">Startup Analyzer</h4>
          <p className="text-xs text-gray-500 mt-1">Analyze business ideas</p>
          <ArrowRight size={16} className="text-gray-600 group-hover:text-green-500 ml-auto mt-2 transition-colors" />
        </Link>
      </div>
    </div>
  );
}
