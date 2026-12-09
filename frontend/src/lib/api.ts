/**
 * API client for the Virality Checker backend.
 *
 * All analyzer submissions go through here. The base URL is configurable via
 * NEXT_PUBLIC_API_URL (see .env.example). Every failure mode — timeout,
 * unreachable API, validation error, server error — surfaces as a typed
 * ApiError with a user-friendly message. There is intentionally NO silent
 * fallback to demo data: failures must be visible to the user.
 */

import { AnalysisResult, ContentPlatform } from '@/types';

const DEFAULT_API_URL = 'http://localhost:4000';
const DEFAULT_TIMEOUT_MS = 15000;

/** Base URL of the backend API, without a trailing slash. */
export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) return DEFAULT_API_URL;
  return raw.replace(/\/+$/, '');
}

export interface AnalyzeRequestPayload {
  title: string;
  description: string;
  platform: ContentPlatform;
  category: string;
  targetAudience: string;
  hashtags?: string;
  creatorFollowerCount?: number;
  historicalEngagement?: {
    views?: number;
    likes?: number;
    comments?: number;
    shares?: number;
  };
}

export type ApiErrorKind =
  | 'timeout'
  | 'unavailable'
  | 'validation'
  | 'server'
  | 'bad-response';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  /** HTTP status, when a response was received. */
  readonly status?: number;
  /** Per-field validation messages, when the backend returned details. */
  readonly fieldErrors?: Record<string, string>;

  constructor(
    kind: ApiErrorKind,
    message: string,
    options: { status?: number; fieldErrors?: Record<string, string>; cause?: unknown } = {}
  ) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = options.status;
    this.fieldErrors = options.fieldErrors;
    if (options.cause !== undefined) {
      (this as { cause?: unknown }).cause = options.cause;
    }
  }
}

interface ApiErrorEnvelope {
  success: false;
  error?: {
    code?: string;
    message?: string;
    details?: { field: string; message: string }[];
  };
}

interface ApiSuccessEnvelope {
  success: true;
  data: AnalysisResult;
  meta?: { apiVersion?: string; notice?: string; generatedAt?: string };
}

function extractFieldErrors(details: { field: string; message: string }[]): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const detail of details) {
    if (!errors[detail.field]) {
      errors[detail.field] = detail.message;
    }
  }
  return errors;
}

/**
 * Submit content for analysis to the backend.
 *
 * @throws {ApiError} on timeout, network failure, validation error, or server error.
 */
export async function analyzeContent(
  payload: AnalyzeRequestPayload,
  options: { timeoutMs?: number } = {}
): Promise<AnalysisResult> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const url = `${getApiBaseUrl()}/api/analyze`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (err) {
    if (controller.signal.aborted) {
      throw new ApiError(
        'timeout',
        `The analysis service did not respond within ${Math.round(timeoutMs / 1000)} seconds. Please try again.`,
        { cause: err }
      );
    }
    throw new ApiError(
      'unavailable',
      `Could not reach the analysis service at ${getApiBaseUrl()}. Please make sure the backend server is running and try again.`,
      { cause: err }
    );
  } finally {
    clearTimeout(timer);
  }

  // Parse the response body defensively.
  let payload_: ApiSuccessEnvelope | ApiErrorEnvelope;
  try {
    payload_ = (await response.json()) as ApiSuccessEnvelope | ApiErrorEnvelope;
  } catch (err) {
    if (response.ok) {
      throw new ApiError('bad-response', 'The analysis service returned an unreadable response.', {
        status: response.status,
        cause: err,
      });
    }
    // Non-OK without JSON body: fall through to generic handling below.
    payload_ = { success: false };
  }

  if (!response.ok || payload_.success !== true) {
    const errorBody = (payload_ as ApiErrorEnvelope).error;
    const fieldErrors =
      errorBody?.details && errorBody.details.length > 0
        ? extractFieldErrors(errorBody.details)
        : undefined;

    if (response.status === 400 && fieldErrors) {
      const summary = Object.entries(fieldErrors)
        .map(([field, message]) => `${field}: ${message}`)
        .join('; ');
      throw new ApiError('validation', `Please fix the following: ${summary}`, {
        status: response.status,
        fieldErrors,
      });
    }

    const message =
      errorBody?.message ??
      `The analysis service returned an error (HTTP ${response.status}). Please try again.`;
    throw new ApiError(response.status >= 500 ? 'server' : 'validation', message, {
      status: response.status,
      fieldErrors,
    });
  }

  const analysis = payload_.data;
  if (!analysis || typeof analysis.viralityScore !== 'number' || !Array.isArray(analysis.strengths)) {
    throw new ApiError(
      'bad-response',
      'The analysis service returned an unexpected response format.',
      { status: response.status }
    );
  }

  return analysis;
}

// ---------------------------------------------------------------------------
// Analysis history (list / detail / delete)
// ---------------------------------------------------------------------------

export interface ListAnalysesParams {
  page?: number;
  pageSize?: number;
  search?: string;
  platform?: string;
  category?: string;
  sortBy?: 'createdAt' | 'overallScore';
  sortOrder?: 'asc' | 'desc';
}

export interface AnalysesPage {
  items: AnalysisResult[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Build the query string for list params, skipping empty values. */
export function buildListQuery(params: ListAnalysesParams): string {
  const search = new URLSearchParams();
  if (params.page !== undefined) search.set('page', String(params.page));
  if (params.pageSize !== undefined) search.set('pageSize', String(params.pageSize));
  if (params.search) search.set('search', params.search);
  if (params.platform) search.set('platform', params.platform);
  if (params.category) search.set('category', params.category);
  if (params.sortBy) search.set('sortBy', params.sortBy);
  if (params.sortOrder) search.set('sortOrder', params.sortOrder);
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

/**
 * Core request helper: performs a fetch, parses the JSON envelope, and maps
 * every failure mode onto a typed `ApiError` (never a silent fallback).
 */
async function requestEnvelope<T extends { success: boolean }>(
  path: string,
  init: RequestInit,
  options: { timeoutMs?: number } = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      ...init,
      signal: controller.signal,
      cache: 'no-store',
    });
  } catch (err) {
    if (controller.signal.aborted) {
      throw new ApiError(
        'timeout',
        `The analysis service did not respond within ${Math.round(timeoutMs / 1000)} seconds. Please try again.`,
        { cause: err }
      );
    }
    throw new ApiError(
      'unavailable',
      `Could not reach the analysis service at ${getApiBaseUrl()}. Please make sure the backend server is running and try again.`,
      { cause: err }
    );
  } finally {
    clearTimeout(timer);
  }

  let body: T | ApiErrorEnvelope;
  try {
    body = (await response.json()) as T | ApiErrorEnvelope;
  } catch (err) {
    if (response.ok) {
      throw new ApiError('bad-response', 'The analysis service returned an unreadable response.', {
        status: response.status,
        cause: err,
      });
    }
    body = { success: false };
  }

  if (!response.ok || (body as { success: boolean }).success !== true) {
    const errorBody = (body as ApiErrorEnvelope).error;
    const fieldErrors =
      errorBody?.details && errorBody.details.length > 0
        ? extractFieldErrors(errorBody.details)
        : undefined;
    const message =
      errorBody?.message ??
      `The analysis service returned an error (HTTP ${response.status}). Please try again.`;
    throw new ApiError(response.status >= 500 ? 'server' : 'validation', message, {
      status: response.status,
      fieldErrors,
    });
  }

  return body as T;
}

/** Fetch one page of analysis history (search / filter / sort / paginate). */
export async function listAnalyses(
  params: ListAnalysesParams = {},
  options: { timeoutMs?: number } = {}
): Promise<AnalysesPage> {
  const body = await requestEnvelope<
    { success: true; data: AnalysesPage } | ApiErrorEnvelope
  >(`/api/analyses${buildListQuery(params)}`, { method: 'GET' }, options);

  const data = (body as { success: true; data: AnalysesPage }).data;
  if (!data || !Array.isArray(data.items) || typeof data.total !== 'number') {
    throw new ApiError('bad-response', 'The analysis service returned an unexpected response format.');
  }
  return data;
}

/** Fetch a single stored analysis by id. */
export async function getAnalysis(
  id: string,
  options: { timeoutMs?: number } = {}
): Promise<AnalysisResult> {
  const body = await requestEnvelope<
    { success: true; data: AnalysisResult } | ApiErrorEnvelope
  >(`/api/analyses/${encodeURIComponent(id)}`, { method: 'GET' }, options);

  const data = (body as { success: true; data: AnalysisResult }).data;
  if (!data || typeof data.viralityScore !== 'number') {
    throw new ApiError('bad-response', 'The analysis service returned an unexpected response format.');
  }
  return data;
}

/** Delete a stored analysis. Throws ApiError (incl. 404) on failure. */
export async function deleteAnalysis(
  id: string,
  options: { timeoutMs?: number } = {}
): Promise<void> {
  await requestEnvelope(
    `/api/analyses/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
    options
  );
}

/** Lightweight health check used to show backend availability in the UI. */
export async function checkApiHealth(timeoutMs = 4000): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${getApiBaseUrl()}/api/health`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
