'use client';

import { useState } from 'react';
import Header from '@/components/layout/Header';
import { generateTrendTopics } from '@/lib/demo-data';
import { TrendTopic } from '@/types';
import { cn, formatNumber } from '@/lib/utils';
import {
  TrendingUp,
  Search,
  AlertTriangle,
  ArrowRight,
  Lightbulb,
  Users,
  Trophy,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';

export default function TrendsPage() {
  const [topics, setTopics] = useState<TrendTopic[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  const loadTrends = async () => {
    setIsLoading(true);
    await new Promise((r) => setTimeout(r, 600));
    setTopics(generateTrendTopics());
    setIsLoading(false);
  };

  useState(() => {
    loadTrends();
  });

  const filtered = topics.filter((t) => {
    const matchesSearch =
      search === '' ||
      t.name.toLowerCase().includes(search.toLowerCase()) ||
      t.category.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      categoryFilter === 'all' || t.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  const categories = [...new Set(topics.map((t) => t.category))];

  const getCompetitionColor = (comp: string) => {
    switch (comp) {
      case 'low':
        return 'bg-green-500/20 text-green-400 border-green-500/20';
      case 'medium':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/20';
      case 'high':
        return 'bg-red-500/20 text-red-400 border-red-500/20';
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/20';
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <Header
        title="Trend Intelligence"
        description="Discover trending topics and emerging social media trends. Data shown is mock data for demonstration."
      >
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-gray-400 hover:text-white transition-colors flex items-center gap-1 text-sm"
          >
            <ArrowRight size={16} className="rotate-180" />
            Back to Dashboard
          </Link>
          <button
            onClick={loadTrends}
            disabled={isLoading}
            className="btn-secondary flex items-center gap-2 text-sm py-2 px-4"
          >
            {isLoading ? (
              <>
                <RefreshCw size={16} className="animate-spin" />
                Refreshing
              </>
            ) : (
              <>
                <RefreshCw size={16} />
                Refresh
              </>
            )}
          </button>
        </div>
      </Header>

      {/* Mock Data Notice */}
      <div className="mb-6 p-4 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
        <div className="flex items-start gap-3">
          <AlertTriangle size={20} className="text-yellow-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm text-yellow-400 font-medium">Mock Data Notice</p>
            <p className="text-sm text-gray-400 mt-1 leading-relaxed">
              The trends shown are demo data for presentation purposes. This platform will eventually integrate with legitimate public data sources and authorized APIs. Never fabricate real-time trend data — always clearly label mock data and distinguish it from live sourced data.
            </p>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search trends..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input-field"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Trends Grid */}
      {filtered.length === 0 ? (
        <div className="card text-center py-16">
          <TrendingUp size={40} className="mx-auto text-gray-600 mb-4" />
          <p className="text-gray-400">No trending topics found</p>
          <p className="text-sm text-gray-500 mt-1">
            {search ? 'Try a different search term' : 'No trends match the selected filters'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((topic) => (
            <div
              key={topic.id}
              className="card p-5 hover:border-accent-cyan/30 transition-all"
            >
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="text-white font-semibold text-lg">{topic.name}</h3>
                  <p className="text-sm text-gray-500 mt-0.5">{topic.category}</p>
                </div>
                <div className="text-right">
                  <div className="flex items-center gap-1">
                    <TrendingUp size={16} className="text-green-400" />
                    <span className="text-lg font-bold text-green-400">
                      +{topic.growthRate}%
                    </span>
                  </div>
                  <p className="text-xs text-gray-500">growth rate</p>
                </div>
              </div>

              {/* Metrics */}
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="text-center p-2 rounded-lg bg-navy-800">
                  <Users size={14} className="text-blue-400 mx-auto mb-1" />
                  <p className="text-xs text-gray-500">Relevance</p>
                  <p className="text-sm font-semibold text-white">
                    {topic.audienceRelevance}%
                  </p>
                </div>
                <div className="text-center p-2 rounded-lg bg-navy-800">
                  <Trophy size={14} className="text-yellow-400 mx-auto mb-1" />
                  <p className="text-xs text-gray-500">Competition</p>
                  <p className={cn(
                    'text-sm font-semibold capitalize',
                    topic.competition === 'low'
                      ? 'text-green-400'
                      : topic.competition === 'medium'
                      ? 'text-yellow-400'
                      : 'text-red-400'
                  )}>
                    {topic.competition}
                  </p>
                </div>
                <div className="text-center p-2 rounded-lg bg-navy-800">
                  <Lightbulb size={14} className="text-purple-400 mx-auto mb-1" />
                  <p className="text-xs text-gray-500">Opportunities</p>
                  <p className="text-sm font-semibold text-white">
                    {topic.opportunities.length}
                  </p>
                </div>
              </div>

              {/* Related Content Ideas */}
              <div className="mb-3">
                <p className="text-xs text-gray-500 mb-2 flex items-center gap-1">
                  <Lightbulb size={12} />
                  Related Content Ideas
                </p>
                <div className="space-y-1">
                  {topic.relatedContentIdeas.slice(0, 3).map((idea, i) => (
                    <p key={i} className="text-sm text-gray-400 pl-3 border-l-2 border-accent-purple/30 leading-relaxed">
                      {idea}
                    </p>
                  ))}
                </div>
              </div>

              {/* Mock indicator */}
              {topic.isMockData && (
                <div className="mt-3 pt-3 border-t border-navy-700 flex items-center gap-2">
                  <span className="text-xs text-gray-600">Mock data</span>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
