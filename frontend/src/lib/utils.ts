import { clsx, type ClassValue } from 'clsx';

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function formatScore(score: number): string {
  return score.toFixed(1);
}

export function getScoreColor(score: number): string {
  if (score >= 70) return 'text-green-400';
  if (score >= 40) return 'text-yellow-400';
  return 'text-red-400';
}

export function getScoreGradient(score: number): string {
  if (score >= 70) return 'from-green-500 to-emerald-500';
  if (score >= 40) return 'from-yellow-500 to-amber-500';
  return 'from-red-500 to-orange-500';
}

export function getPotentialLabel(level: 'low' | 'medium' | 'high'): string {
  switch (level) {
    case 'high':
      return 'High Potential';
    case 'medium':
      return 'Medium Potential';
    case 'low':
      return 'Low Potential';
  }
}

export function getPotentialColor(level: 'low' | 'medium' | 'high'): string {
  switch (level) {
    case 'high':
      return 'badge-high';
    case 'medium':
      return 'badge-medium';
    case 'low':
      return 'badge-low';
  }
}

export function formatNumber(num: number): string {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
  return num.toFixed(0);
}

export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

export function platformLabel(platform: string): string {
  const labels: Record<string, string> = {
    'instagram-reels': 'Instagram Reels',
    'youtube-shorts': 'YouTube Shorts',
    linkedin: 'LinkedIn',
    x: 'X (Twitter)',
  };
  return labels[platform] || platform;
}

export function platformColor(platform: string): string {
  const colors: Record<string, string> = {
    'instagram-reels': 'text-pink-500',
    'youtube-shorts': 'text-red-500',
    linkedin: 'text-blue-600',
    x: 'text-gray-900',
  };
  return colors[platform] || 'text-gray-400';
}
