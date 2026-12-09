'use client';

import { useState } from 'react';
import { PLATFORMS, CONTENT_CATEGORIES, TARGET_AUDIENCES, ContentPlatform } from '@/types';
import { cn } from '@/lib/utils';
import { Sparkles } from 'lucide-react';

interface AnalysisFormProps {
  onSubmit: (data: {
    title: string;
    description: string;
    platform: 'instagram-reels' | 'youtube-shorts' | 'linkedin' | 'x';
    category: string;
    targetAudience: string;
    hashtags: string;
    creatorFollowerCount: string;
  }) => void;
  isSubmitting?: boolean;
}

export default function AnalysisForm({ onSubmit, isSubmitting = false }: AnalysisFormProps) {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    platform: 'instagram-reels' as ContentPlatform,
    category: 'Educational',
    targetAudience: 'Gen Z (18-24)',
    hashtags: '',
    creatorFollowerCount: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.title.trim()) newErrors.title = 'Title is required';
    if (formData.title.trim().length < 5) newErrors.title = 'Title must be at least 5 characters';
    if (!formData.description.trim()) newErrors.description = 'Description is required';
    if (formData.description.trim().length < 20) newErrors.description = 'Description must be at least 20 characters';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      onSubmit(formData);
    }
  };

  const update = (field: string, value: string) => {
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
          maxLength={2000}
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
          />
        </div>
        <div>
          <label className="label">Creator Follower Count (optional)</label>
          <input
            type="number"
            value={formData.creatorFollowerCount}
            onChange={(e) => update('creatorFollowerCount', e.target.value)}
            placeholder="e.g., 50000"
            className="input-field"
            min="0"
          />
        </div>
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
