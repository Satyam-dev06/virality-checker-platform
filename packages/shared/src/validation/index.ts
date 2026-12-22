/**
 * Shared validation helpers and numeric input parsers.
 *
 * Preserves existing validation rules and user-facing error messages so
 * frontend and shared tests behave identically.
 */

import {
  DESCRIPTION_MAX_LENGTH,
  DESCRIPTION_MIN_LENGTH,
  TITLE_MAX_LENGTH,
  TITLE_MIN_LENGTH,
} from '../constants';
import type { ContentPlatform } from '../types';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export interface AnalysisValidationInput {
  title: string;
  description: string;
  platform: ContentPlatform;
  category: string;
  targetAudience: string;
}

export function validateAnalysisInput(input: AnalysisValidationInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.title || input.title.trim().length === 0) {
    errors.title = 'Title or idea is required';
  } else if (input.title.trim().length < TITLE_MIN_LENGTH) {
    errors.title = `Title must be at least ${TITLE_MIN_LENGTH} characters`;
  } else if (input.title.trim().length > TITLE_MAX_LENGTH) {
    errors.title = `Title must be under ${TITLE_MAX_LENGTH} characters`;
  }

  if (!input.description || input.description.trim().length === 0) {
    errors.description = 'Description or script is required';
  } else if (input.description.trim().length < DESCRIPTION_MIN_LENGTH) {
    errors.description = `Description must be at least ${DESCRIPTION_MIN_LENGTH} characters`;
  } else if (input.description.trim().length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be under ${DESCRIPTION_MAX_LENGTH} characters`;
  }

  if (!input.platform) {
    errors.platform = 'Platform is required';
  }

  if (!input.category) {
    errors.category = 'Category is required';
  }

  if (!input.targetAudience) {
    errors.targetAudience = 'Target audience is required';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Parse an optional non-negative integer input string using `Number()`.
 *
 * Returns `undefined` for empty strings and rejects non-integer, negative,
 * non-finite, or unsafe values instead of silently truncating them.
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
