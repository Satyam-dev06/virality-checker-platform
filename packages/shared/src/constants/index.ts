/**
 * Shared domain constants, reference values, and validation bounds.
 *
 * Pure data only — zero framework, DOM, or Node-only dependencies.
 */

export const SUPPORTED_PLATFORMS = [
  'instagram-reels',
  'youtube-shorts',
  'linkedin',
  'x',
] as const;

export interface PlatformOption {
  value: (typeof SUPPORTED_PLATFORMS)[number];
  label: string;
  icon: string;
}

export const PLATFORMS: PlatformOption[] = [
  { value: 'instagram-reels', label: 'Instagram Reels', icon: 'instagram' },
  { value: 'youtube-shorts', label: 'YouTube Shorts', icon: 'youtube' },
  { value: 'linkedin', label: 'LinkedIn', icon: 'linkedin' },
  { value: 'x', label: 'X (Twitter)', icon: 'x' },
];

export const SUPPORTED_CATEGORIES = [
  'Educational',
  'Entertaining',
  'Inspirational',
  'Productivity',
  'Tech & Innovation',
  'Business & Finance',
  'Health & Wellness',
  'Lifestyle',
  'Entertainment',
  'News & Current Events',
  'How-to & Tutorials',
  'Behind the Scenes',
  'Other',
] as const;

export const CONTENT_CATEGORIES: string[] = [...SUPPORTED_CATEGORIES];

export const SUPPORTED_TARGET_AUDIENCES = [
  'Gen Z (18-24)',
  'Millennials (25-34)',
  'Gen X (35-44)',
  'Baby Boomers (45+)',
  'Professionals',
  'Entrepreneurs',
  'Students',
  'Creators & Influencers',
  'Tech Enthusiasts',
  'General Audience',
] as const;

export const TARGET_AUDIENCES: string[] = [...SUPPORTED_TARGET_AUDIENCES];

// Shared numeric bounds (kept identical across frontend validation, API schemas, and persistence)
export const MAX_HISTORICAL_ENGAGEMENT_METRIC = 1_000_000_000_000;
export const MAX_CREATOR_FOLLOWER_COUNT = 2_000_000_000;

// Shared string & array validation limits
export const TITLE_MIN_LENGTH = 4;
export const TITLE_MAX_LENGTH = 200;
export const DESCRIPTION_MIN_LENGTH = 15;
export const DESCRIPTION_MAX_LENGTH = 5000;
export const TARGET_AUDIENCE_MIN_LENGTH = 1;
export const TARGET_AUDIENCE_MAX_LENGTH = 200;
export const HASHTAGS_MAX_LENGTH = 500;
export const HASHTAGS_MAX_ITEMS = 30;
export const HASHTAG_ITEM_MAX_LENGTH = 100;
