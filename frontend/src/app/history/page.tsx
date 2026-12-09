'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Header from '@/components/layout/Header';
import AnalysisList, { type HistorySort } from '@/components/history/AnalysisList';
import AnalysisResults from '@/components/analyze/AnalysisResults';

import { AnalysisResult, CONTENT_CATEGORIES, PLATFORMS } from '@/types';
import {
  listAnalyses,
  getAnalysis,
  deleteAnalysis,
  ApiError,
  type AnalysesPage,
} from '@/lib/api';
import { History, Plus, AlertTriangle, Search, Filter, X, Loader2, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

const PAGE_SIZE = 10;

/** Debounce delay for the server-side search input. */
const SEARCH_DEBOUNCE_MS = 350;

function mapSortToApi(sort: HistorySort): { sortBy: 'createdAt' | 'overallScore'; sortOrder: 'asc' | 'desc' } {
  switch (sort) {
    case 'oldest':
      return { sortBy: 'createdAt', sortOrder: 'asc' };
    case 'score-desc':
      return { sortBy: 'overallScore', sortOrder: 'desc' };
    case 'score-asc':
      return { sortBy: 'overallScore', sortOrder: 'asc' };
    case 'newest':
    default:
      return { sortBy: 'createdAt', sortOrder: 'desc' };
  }
}

export default function HistoryPage() {
  // --- List state ---------------------------------------------------------
  const [data, setData] = useState<AnalysesPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // --- Query state --------------------------------------------------------
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [platform, setPlatform] = useState('all');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState<HistorySort>('newest');
  const [page, setPage] = useState(1);

  // --- Detail state -------------------------------------------------------
  const [detail, setDetail] = useState<AnalysisResult | null>(null);
  const [detailLoading, setIdLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // --- Delete state -------------------------------------------------------
  const [confirmDelete, setConfirmDelete] = useState<AnalysisResult | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Guards against out-of-order responses when queries change quickly.
  const requestId = useRef(0);

  // Debounce the search input into the executed query.
  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return;
    const timer = setTimeout(() => {
      setSearch(next);
      setPage(1); // A new search starts back at page 1.
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  const fetchPage = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listAnalyses({
        page,
        pageSize: PAGE_SIZE,
        search: search || undefined,
        platform: platform !== 'all' ? platform : undefined,
        category: category !== 'all' ? category : undefined,
        ...mapSortToApi(sort),
      });
      // Ignore stale responses from a superseded query.
      if (id !== requestId.current) return;
      setData(result);
      // If the current page ran past the end (e.g. after a delete), step back.
      if (result.totalPages > 0 && result.page > result.totalPages) {
        setPage(result.totalPages);
      }
    } catch (err) {
      if (id !== requestId.current) return;
      const message =
        err instanceof ApiError
          ? err.message
          : 'Something went wrong while loading your analysis history.';
      setError(message);
      setData(null);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [page, search, platform, category, sort]);

  useEffect(() => {
    void fetchPage();
  }, [fetchPage]);

  const handleFilterChange =
    (setter: (value: string) => void) => (value: string) => {
      setter(value);
      setPage(1);
    };

  // --- Detail -------------------------------------------------------------
  const handleSelect = useCallback(async (analysis: AnalysisResult) => {
    setDetailError(null);
    setDetail(null);
    setIdLoading(true);
    try {
      const record = await getAnalysis(analysis.id);
      setDetail(record);
    } catch (err) {
      setDetailError(
        err instanceof ApiError
          ? err.message
          : 'Could not load this analysis. Please try again.'
      );
    } finally {
      setIdLoading(false);
    }
  }, []);

  const closeDetail = () => {
    setDetail(null);
    setDetailError(null);
    setIdLoading(false);
  };

  // --- Delete -------------------------------------------------------------
  const handleDelete = useCallback(async (id: string) => {
    setDeleteError(null);
    setNotice(null);
    try {
      await deleteAnalysis(id);
      setNotice('Analysis deleted.');
      setConfirmDelete(null);
      setDetail((prev) => (prev?.id === id ? null : prev));
      await fetchPage();
    } catch (err) {
      setDeleteError(
        err instanceof ApiError
          ? err.message
          : 'Could not delete this analysis. Please try again.'
      );
    } finally {
      setDeleting(false);
    }
  }, [fetchPage]);

  const hasActiveFilters = search !== '' || platform !== 'all' || category !== 'all';

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setPlatform('all');
    setCategory('all');
    setPage(1);
  };

  // Auto-dismiss transient notices.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  // --- Detail view --------------------------------------------------------
  if (detailLoading || detail || detailError) {
    return (
      <div className="max-w-4xl mx-auto">
        <Header
          title="Analysis Detail"
          description="Full breakdown of the selected analysis."
        >
          <button
            onClick={closeDetail}
            className="text-gray-400 hover:text-white transition-colors flex items-center gap-1 text-sm"
          >
            <ArrowLeft size={16} />
            Back to History
          </button>
        </Header>

        {detailLoading && (
          <div className="card flex items-center justify-center gap-3 py-16 text-gray-400">
            <Loader2 size={20} className="animate-spin" />
            Loading analysis…
          </div>
        )}

        {!detailLoading && detailError && (
          <div className="card border-red-500/30 bg-red-500/5 text-center py-12" role="alert">
            <AlertTriangle size={24} className="text-red-400 mx-auto mb-3" />
            <p className="text-gray-300">{detailError}</p>
            <button onClick={closeDetail} className="btn-primary mt-4 text-sm py-2.5 px-5">
              Back to History
            </button>
          </div>
        )}

        {!detailLoading && detail && (
          <AnalysisResults result={detail} />
        )}
      </div>
    );
  }

  // --- List view ----------------------------------------------------------
  return (
    <div className="max-w-4xl mx-auto">
      <Header
        title="Analysis History"
        description="View and manage your past content analyses. Search, filter, and sort through your analysis history."
      >
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="text-gray-400 hover:text-white transition-colors flex items-center gap-1 text-sm"
          >
            <History size={16} className="rotate-180" />
            Back to Dashboard
          </Link>
          <Link
            href="/analyze"
            className="btn-primary flex items-center gap-2 text-sm py-2.5 px-5"
          >
            <Plus size={18} />
            New Analysis
          </Link>
        </div>
      </Header>

      {/* Prototype Notice */}
      <div className="mb-6 p-4 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
        <div className="flex items-start gap-3">
          <AlertTriangle size={18} className="text-yellow-400 mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-sm text-yellow-400 font-medium">Prototype Estimate</p>
            <p className="text-sm text-gray-400 mt-1 leading-relaxed">
              Stored analyses are heuristic prototype estimates, not predictions from a trained
              machine-learning model.
            </p>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search title or description..."
            className="input-field pl-10"
            aria-label="Search analyses"
          />
        </div>
        <div className="relative">
          <Filter size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
          <select
            value={platform}
            onChange={(e) => handleFilterChange(setPlatform)(e.target.value)}
            className="input-field pl-10 pr-8"
            aria-label="Filter by platform"
          >
            <option value="all">All Platforms</option>
            {PLATFORMS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div className="relative">
          <select
            value={category}
            onChange={(e) => handleFilterChange(setCategory)(e.target.value)}
            className="input-field pl-3 pr-8"
            aria-label="Filter by category"
          >
            <option value="all">All Categories</option>
            {CONTENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-white transition-colors px-3"
          >
            <X size={14} />
            Clear
          </button>
        )}
      </div>

      {/* Transient notice / delete error */}
      {notice && (
        <div
          className="mb-4 p-3 rounded-xl bg-green-500/10 border border-green-500/20 text-sm text-green-400"
          role="status"
        >
          {notice}
        </div>
      )}
      {deleteError && (
        <div
          className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-400"
          role="alert"
        >
          {deleteError}
        </div>
      )}

      <AnalysisList
        analyses={data?.items ?? []}
        loading={loading}
        error={error}
        total={data?.total ?? 0}
        totalPages={data?.totalPages ?? 0}
        page={data?.page ?? page}
        pageSize={data?.pageSize ?? PAGE_SIZE}
        search={search}
        hasActiveFilters={hasActiveFilters}
        sort={sort}
        deletingId={deleting ? confirmDelete?.id ?? null : null}
        onSortChange={(value) => {
          setSort(value);
          setPage(1);
        }}
        onPageChange={setPage}
        onRetry={() => void fetchPage()}
        onDelete={(id) => {
          const target =
            data?.items.find((a) => a.id === id) ?? ({ id } as AnalysisResult);
          setDeleteError(null);
          setConfirmDelete(target);
        }}
        onSelect={(analysis) => void handleSelect(analysis)}
      />

      {/* Delete confirmation */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
        >
          <div className="card w-full max-w-md border-red-500/20">
            <h3 id="delete-confirm-title" className="text-lg font-semibold text-white mb-2">
              Delete this analysis?
            </h3>
            <p className="text-sm text-gray-400 leading-relaxed">
              <span className="text-gray-200">&ldquo;{confirmDelete.title}&rdquo;</span> will be
              permanently removed from your history. This cannot be undone.
            </p>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setConfirmDelete(null);
                  setDeleteError(null);
                }}
                disabled={deleting}
                className="text-sm text-gray-400 hover:text-white transition-colors px-4 py-2.5"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setDeleting(true);
                  void handleDelete(confirmDelete.id);
                }}
                disabled={deleting}
                className="inline-flex items-center gap-2 bg-red-500 hover:bg-red-600 disabled:opacity-60 text-white text-sm font-medium px-4 py-2.5 rounded-lg transition-colors"
              >
                {deleting && <Loader2 size={16} className="animate-spin" />}
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
