'use client';

import { AnalysisResult } from '@/types';
import { cn, formatScore, getScoreColor, platformLabel, truncateText } from '@/lib/utils';
import {
  Trash2,
  Search,
  Filter,
  Calendar,
  Hash,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

export type HistorySort = 'newest' | 'oldest' | 'score-desc' | 'score-asc';

interface AnalysisListProps {
  /** Page of analyses fetched from the API. */
  analyses: AnalysisResult[];
  /** Whether a page fetch is in flight. */
  loading: boolean;
  /** User-facing error message for the last failed fetch, if any. */
  error: string | null;
  /** Server-side total (may exceed `analyses.length`). */
  total: number;
  totalPages: number;
  page: number;
  pageSize: number;
  /** Active search term (drives the empty-state copy). */
  search: string;
  /** Whether any filter/search is active (vs. a truly empty history). */
  hasActiveFilters: boolean;
  sort: HistorySort;
  /** Id of the row currently being deleted, if any. */
  deletingId: string | null;

  onSortChange: (sort: HistorySort) => void;
  onPageChange: (page: number) => void;
  onRetry: () => void;
  onDelete: (id: string) => void;
  onSelect: (analysis: AnalysisResult) => void;
}

const SORT_OPTIONS: { value: HistorySort; label: string }[] = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'score-desc', label: 'Highest score' },
  { value: 'score-asc', label: 'Lowest score' },
];

export default function AnalysisList({
  analyses,
  loading,
  error,
  total,
  totalPages,
  page,
  pageSize,
  search,
  hasActiveFilters,
  sort,
  deletingId,
  onSortChange,
  onPageChange,
  onRetry,
  onDelete,
  onSelect,
}: AnalysisListProps) {
  const canPrev = page > 1 && !loading;
  const canNext = page < totalPages && !loading;

  return (
    <div className="space-y-4">
      {/* Sort control */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <p className="text-sm text-gray-500" aria-live="polite">
          {loading
            ? 'Loading analyses…'
            : `${total} analysis ${total === 1 ? 'result' : 'results'}`}
        </p>
        <div className="relative">
          <ArrowUpDown
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none"
          />
          <select
            value={sort}
            onChange={(e) => onSortChange(e.target.value as HistorySort)}
            className="input-field pl-10 pr-8"
            aria-label="Sort analyses"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Error state */}
      {error && !loading && (
        <div
          className="card border-red-500/30 bg-red-500/5 text-center py-10"
          role="alert"
        >
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/10 flex items-center justify-center">
            <AlertTriangle size={24} className="text-red-400" />
          </div>
          <p className="text-gray-300">{error}</p>
          <button
            onClick={onRetry}
            className="btn-primary mt-4 inline-flex items-center gap-2 text-sm py-2.5 px-5"
          >
            <RefreshCw size={16} />
            Try again
          </button>
        </div>
      )}

      {/* Loading skeleton (first load) */}
      {loading && analyses.length === 0 && !error && (
        <div className="space-y-2" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card animate-pulse flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-navy-700" />
              <div className="flex-1 space-y-2">
                <div className="h-4 bg-navy-700 rounded w-2/3" />
                <div className="h-3 bg-navy-800 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && analyses.length === 0 && (
        <div className="card text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-navy-800 flex items-center justify-center">
            <Search size={24} className="text-gray-600" />
          </div>
          <p className="text-gray-400">
            {hasActiveFilters ? 'No analyses found' : 'No analyses yet'}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {hasActiveFilters
              ? 'Try a different search term or clear your filters'
              : 'Analyze your first content idea to get started'}
          </p>
        </div>
      )}

      {/* Analysis cards */}
      {!error && analyses.length > 0 && (
        <div className="space-y-2">
          {analyses.map((analysis) => {
            const isDeleting = deletingId === analysis.id;
            return (
              <div
                key={analysis.id}
                className={cn(
                  'card card-hover cursor-pointer flex items-start gap-4 hover:border-accent-purple/30 transition-all',
                  isDeleting && 'opacity-50 pointer-events-none'
                )}
                onClick={() => !isDeleting && onSelect(analysis)}
              >
                {/* Score indicator */}
                <div className="flex flex-col items-center gap-1 flex-shrink-0 w-14">
                  <div
                    className={cn(
                      'w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold',
                      analysis.viralityScore >= 70
                        ? 'bg-green-500/20 text-green-400'
                        : analysis.viralityScore >= 40
                        ? 'bg-yellow-500/20 text-yellow-400'
                        : 'bg-red-500/20 text-red-400'
                    )}
                  >
                    {Math.round(analysis.viralityScore)}
                  </div>
                  <span className="text-xs text-gray-500 capitalize">
                    {analysis.potentialLevel}
                  </span>
                </div>

                {/* Content info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-white font-medium truncate">
                      {analysis.title}
                    </h3>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!isDeleting) onDelete(analysis.id);
                      }}
                      disabled={isDeleting}
                      className="p-1.5 rounded-lg hover:bg-red-500/10 text-gray-500 hover:text-red-400 transition-colors flex-shrink-0 disabled:opacity-50"
                      title="Delete analysis"
                      aria-label={`Delete analysis: ${analysis.title}`}
                    >
                      {isDeleting ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : (
                        <Trash2 size={16} />
                      )}
                    </button>
                  </div>
                  <p className="text-sm text-gray-400 mt-1 line-clamp-1">
                    {truncateText(analysis.description, 100)}
                  </p>
                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <Hash size={12} />
                      {analysis.category}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar size={12} />
                      {new Date(analysis.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                {/* Platform badge */}
                <div className="flex flex-col items-end gap-1 flex-shrink-0">
                  <span className="badge bg-navy-800 text-gray-400 border-navy-700 capitalize">
                    {platformLabel(analysis.platform)}
                  </span>
                  <div className="w-20 h-1.5 bg-navy-700 rounded-full overflow-hidden">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all',
                        analysis.viralityScore >= 70
                          ? 'bg-gradient-to-r from-green-500 to-emerald-500'
                          : analysis.viralityScore >= 40
                          ? 'bg-gradient-to-r from-yellow-500 to-amber-500'
                          : 'bg-gradient-to-r from-red-500 to-orange-500'
                      )}
                      style={{ width: `${analysis.viralityScore}%` }}
                    />
                  </div>
                  <span className={cn('text-xs font-medium', getScoreColor(analysis.viralityScore))}>
                    {formatScore(analysis.viralityScore)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {!error && totalPages > 1 && (
        <nav
          className="flex items-center justify-between pt-2"
          aria-label="History pagination"
        >
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={!canPrev}
            className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <ChevronLeft size={16} />
            Previous
          </button>
          <span className="text-sm text-gray-500">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={!canNext}
            className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Next
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}
