'use client';

import { useState } from 'react';
import { PLATFORMS, CONTENT_CATEGORIES, TARGET_AUDIENCES, ContentPlatform } from '@/types';
import { validateAnalysisInput } from '@/lib/scoring';
import { cn } from '@/lib/utils';
import { ChevronDown, ChevronUp, Sparkles } from 'lucide-react';

export interface AnalysisFormValues {
  title: string;
  description: string;
  platform: 'instagram-reels' | 'youtube-shorts' | 'linkedin' | 'x';
  category: string;
  targetAudience: string;
  hashtags: string;
  creatorFollowerCount: string;
  historicalViews: string;
  historicalLikes: string;
  historicalComments: string;
  historicalShares: string;
}

interface AnalysisFormProps {
  onSubmit: (data: AnalysisFormValues) => void;
  isSubmitting?: boolean;
}

const MAX_ENGAGEMENT_METRIC = 1_000_000_000_000;

function validateOptionalMetric(raw: string, label: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  if (!Number.isInteger(num) || num < 0) {
    return `${label} must be a non-negative whole number`;
  }
  if (num > MAX_ENGAGEMENT_METRIC) {
    return `${label} exceeds the maximum allowed value`;
  }
  return null;
}

export default function AnalysisForm({ onSubmit, isSubmitting = false }: AnalysisFormProps) {
  const [formData, setFormData] = useState<AnalysisFormValues>({
    title: '',
    description: '',
    platform: 'instagram-reels' as ContentPlatform,
    category: 'Educational',
    targetAudience: 'Gen Z (18-24)',
    hashtags: '',
    creatorFollowerCount: '',
    historicalViews: '',
    historicalLikes: '',
    historicalComments: '',
    historicalShares: '',
  });

  const [showHistorical, setShowHistorical] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const baseValidation = validateAnalysisInput({
      title: formData.title,
      description: formData.description,
      platform: formData.platform,
      category: formData.category,
      targetAudience: formData.targetAudience,
    });
    const newErrors: Record<string, string> = { ...baseValidation.errors };

    if (formData.creatorFollowerCount.trim()) {
      const followers = Number(formData.creatorFollowerCount.trim());
      if (!Number.isInteger(followers) || followers < 0 || followers > 2_000_000_000) {
        newErrors.creatorFollowerCount = 'Follower count must be a non-negative integer (up to 2,000,000,000)';
      }
    }

    const metricFields: Array<[keyof AnalysisFormValues, string]> = [
      ['historicalViews', 'Views'],
      ['historicalLikes', 'Likes'],
      ['historicalComments', 'Comments'],
      ['historicalShares', 'Shares'],
    ];
    for (const [key, label] of metricFields) {
      const err = validateOptionalMetric(formData[key], label);
      if (err) newErrors[key] = err;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      onSubmit(formData);
    }
  };

  const update = (field: keyof AnalysisFormValues, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Content Title */}
      <div>
        <label className="label">Content Title or Idea</label>
        <input
          type="text"
          value={formData.title}
          onChange={(e) => update('title', e.target.value)}
          placeholder="e.g., 5 AI Tools That Will Change Your Workflow"
          className={cn('input-field', errors.title ? 'border-red-500' : '')}
          maxLength={200}
        />
        {errors.title && <p className="text-red-400 text-xs mt-1">{errors.title}</p>}
      </div>

      {/* Content Description */}
      <div>
        <label className="label">Content Description or Script</label>
        <textarea
          value={formData.description}
          onChange={(e) => update('description', e.target.value)}
          placeholder="Describe your content idea, script, or what you plan to create..."
          className={cn('input-field min-h-[120px] resize-y', errors.description ? 'border-red-500' : '')}
          rows={4}
          maxLength={5000}
        />
        {errors.description && <p className="text-red-400 text-xs mt-1">{errors.description}</p>}
      </div>

      {/* Platform & Category Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="label">Target Platform</label>
          <select
            value={formData.platform}
            onChange={(e) => update('platform', e.target.value)}
            className="input-field"
          >
            {PLATFORMS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Content Category</label>
          <select
            value={formData.category}
            onChange={(e) => update('category', e.target.value)}
            className="input-field"
          >
            {CONTENT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Target Audience */}
      <div>
        <label className="label">Target Audience</label>
        <select
          value={formData.targetAudience}
          onChange={(e) => update('targetAudience', e.target.value)}
          className="input-field"
        >
          {TARGET_AUDIENCES.map((aud) => (
            <option key={aud} value={aud}>
              {aud}
            </option>
          ))}
        </select>
      </div>

      {/* Optional Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="label">Hashtags (optional, comma-separated)</label>
          <input
            type="text"
            value={formData.hashtags}
            onChange={(e) => update('hashtags', e.target.value)}
            placeholder="#AI #productivity #tech"
            className="input-field"
            maxLength={500}
          />
        </div>
        <div>
          <label className="label">Creator Follower Count (optional)</label>
          <input
            type="number"
            value={formData.creatorFollowerCount}
            onChange={(e) => update('creatorFollowerCount', e.target.value)}
            placeholder="e.g., 50000"
            className={cn('input-field', errors.creatorFollowerCount ? 'border-red-500' : '')}
            min="0"
          />
          {errors.creatorFollowerCount && (
            <p className="text-red-400 text-xs mt-1">{errors.creatorFollowerCount}</p>
          )}
        </div>
      </div>

      {/* Collapsible Historical Engagement */}
      <div className="rounded-xl border border-navy-700 bg-navy-800/40">
        <button
          type="button"
          onClick={() => setShowHistorical((prev) => !prev)}
          aria-expanded={showHistorical}
          className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-medium text-gray-300 hover:text-white transition-colors"
        >
          <span>Historical Engagement Metrics (Optional)</span>
          {showHistorical ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        {showHistorical && (
          <div className="px-4 pb-4 pt-1 border-t border-navy-700/70 space-y-3">
            <p className="text-xs text-gray-400">
              Provide past post performance (views, likes, comments, shares) to refine the heuristic shareability factor. Leave blank if unavailable.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label" htmlFor="historicalViews">Views</label>
                <input
                  id="historicalViews"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.historicalViews}
                  onChange={(e) => update('historicalViews', e.target.value)}
                  placeholder="e.g., 10000"
                  className={cn('input-field', errors.historicalViews ? 'border-red-500' : '')}
                />
                {errors.historicalViews && (
                  <p className="text-red-400 text-xs mt-1">{errors.historicalViews}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="historicalLikes">Likes</label>
                <input
                  id="historicalLikes"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.historicalLikes}
                  onChange={(e) => update('historicalLikes', e.target.value)}
                  placeholder="e.g., 850"
                  className={cn('input-field', errors.historicalLikes ? 'border-red-500' : '')}
                />
                {errors.historicalLikes && (
                  <p className="text-red-400 text-xs mt-1">{errors.historicalLikes}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="historicalComments">Comments</label>
                <input
                  id="historicalComments"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.historicalComments}
                  onChange={(e) => update('historicalComments', e.target.value)}
                  placeholder="e.g., 75"
                  className={cn('input-field', errors.historicalComments ? 'border-red-500' : '')}
                />
                {errors.historicalComments && (
                  <p className="text-red-400 text-xs mt-1">{errors.historicalComments}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="historicalShares">Shares</label>
                <input
                  id="historicalShares"
                  type="number"
                  min="0"
                  step="1"
                  value={formData.historicalShares}
                  onChange={(e) => update('historicalShares', e.target.value)}
                  placeholder="e.g., 120"
                  className={cn('input-field', errors.historicalShares ? 'border-red-500' : '')}
                />
                {errors.historicalShares && (
                  <p className="text-red-400 text-xs mt-1">{errors.historicalShares}</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Submit Button */}
      <div className="pt-4">
        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-primary w-full flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <Sparkles size={20} />
              Analyze Content
            </>
          )}
        </button>
        <p className="text-xs text-gray-500 text-center mt-3">
          Results are prototype estimates, not predictions from a trained ML model.
        </p>
      </div>
    </form>
  );
}
