import { validateAnalysisInput } from '@/lib/scoring';
import type { AnalyzeRequestPayload } from '@/lib/api';
import type { ContentPlatform } from '@/types';

export const MAX_FOLLOWER_COUNT = 2_000_000_000;
export const MAX_ENGAGEMENT_METRIC = 1_000_000_000_000;

export interface AnalysisFormValues {
  title: string;
  description: string;
  platform: ContentPlatform;
  category: string;
  targetAudience: string;
  hashtags: string;
  creatorFollowerCount: string;
  historicalViews: string;
  historicalLikes: string;
  historicalComments: string;
  historicalShares: string;
}

export interface HistoricalEngagementPayload {
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
}

/**
 * Parse an optional non-negative integer input string using `Number()`.
 *
 * Returns `undefined` for empty strings and rejects non-integer, negative,
 * non-finite, or unsafe values (such as decimals or trailing text) instead of
 * silently truncating them like `Number.parseInt()`. Scientific notation
 * representing a safe non-negative integer (e.g. `"1e3"` -> `1000`) is kept.
 */
export function parseOptionalInt(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 0) {
    return undefined;
  }
  return num === 0 ? 0 : num;
}

function validateOptionalNonNegativeInt(
  raw: string,
  max: number,
  invalidMessage: string,
  maxMessage: string
): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = parseOptionalInt(trimmed);
  if (parsed === undefined) {
    return invalidMessage;
  }
  if (parsed > max) {
    return maxMessage;
  }
  return null;
}

/**
 * Validate all fields of the content analysis form, including optional numeric
 * inputs (`creatorFollowerCount` and `historicalEngagement` metrics).
 */
export function validateAnalyzeForm(data: AnalysisFormValues): {
  valid: boolean;
  errors: Record<string, string>;
} {
  const baseValidation = validateAnalysisInput({
    title: data.title,
    description: data.description,
    platform: data.platform,
    category: data.category,
    targetAudience: data.targetAudience,
  });
  const errors: Record<string, string> = { ...baseValidation.errors };

  const followerError = validateOptionalNonNegativeInt(
    data.creatorFollowerCount,
    MAX_FOLLOWER_COUNT,
    'Follower count must be a non-negative integer (up to 2,000,000,000)',
    'Follower count must be a non-negative integer (up to 2,000,000,000)'
  );
  if (followerError) {
    errors.creatorFollowerCount = followerError;
  }

  const metricFields: Array<[keyof AnalysisFormValues, string]> = [
    ['historicalViews', 'Views'],
    ['historicalLikes', 'Likes'],
    ['historicalComments', 'Comments'],
    ['historicalShares', 'Shares'],
  ];
  for (const [key, label] of metricFields) {
    const err = validateOptionalNonNegativeInt(
      data[key],
      MAX_ENGAGEMENT_METRIC,
      `${label} must be a non-negative whole number`,
      `${label} exceeds the maximum allowed value`
    );
    if (err) {
      errors[key] = err;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

function parseValidatedOptionalInt(
  raw: string,
  fieldLabel: string,
  max: number
): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const parsed = parseOptionalInt(trimmed);
  if (parsed === undefined) {
    throw new Error(`${fieldLabel} must be a non-negative whole number`);
  }
  if (parsed > max) {
    throw new Error(`${fieldLabel} exceeds the maximum allowed value`);
  }
  return parsed;
}

/**
 * Build the optional `historicalEngagement` object from form fields.
 * Throws if any non-empty field is not a valid non-negative integer within bounds.
 */
export function buildHistoricalEngagement(
  data: Pick<
    AnalysisFormValues,
    'historicalViews' | 'historicalLikes' | 'historicalComments' | 'historicalShares'
  >
): HistoricalEngagementPayload | undefined {
  const views = parseValidatedOptionalInt(data.historicalViews, 'Views', MAX_ENGAGEMENT_METRIC);
  const likes = parseValidatedOptionalInt(data.historicalLikes, 'Likes', MAX_ENGAGEMENT_METRIC);
  const comments = parseValidatedOptionalInt(data.historicalComments, 'Comments', MAX_ENGAGEMENT_METRIC);
  const shares = parseValidatedOptionalInt(data.historicalShares, 'Shares', MAX_ENGAGEMENT_METRIC);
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

/**
 * Validate and serialize form values into an `AnalyzeRequestPayload`.
 * Throws if required fields or non-empty optional numeric fields are invalid.
 */
export function buildAnalyzePayload(data: AnalysisFormValues): AnalyzeRequestPayload {
  const validation = validateAnalyzeForm(data);
  if (!validation.valid) {
    throw new Error(Object.values(validation.errors)[0]);
  }

  const creatorFollowerCount = parseValidatedOptionalInt(
    data.creatorFollowerCount,
    'Follower count',
    MAX_FOLLOWER_COUNT
  );
  const historicalEngagement = buildHistoricalEngagement(data);
  const hashtags = data.hashtags.trim();

  return {
    title: data.title.trim(),
    description: data.description.trim(),
    platform: data.platform,
    category: data.category,
    targetAudience: data.targetAudience,
    ...(hashtags && { hashtags }),
    ...(creatorFollowerCount !== undefined && { creatorFollowerCount }),
    ...(historicalEngagement && { historicalEngagement }),
  };
}
