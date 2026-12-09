'use client';

import { useEffect, useState } from 'react';
import { cn, getScoreGradient, formatScore, getScoreColor } from '@/lib/utils';

interface ScoreBarProps {
  label: string;
  score: number;
  maxScore?: number;
  showValue?: boolean;
  className?: string;
  animateProp?: boolean;
}

export default function ScoreBar({
  label,
  score,
  maxScore = 100,
  showValue = true,
  className,
  animateProp = true,
}: ScoreBarProps) {
  const [animatedScore, setAnimatedScore] = useState(0);

  useEffect(() => {
    if (!animateProp) {
      setAnimatedScore(score);
      return;
    }

    const duration = 800;
    const startTime = Date.now();
    const startScore = animatedScore;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startScore + (score - startScore) * eased;
      setAnimatedScore(Math.min(current, maxScore));

      if (progress < 1) {
        requestAnimationFrame(tick);
      }
    };

    requestAnimationFrame(tick);
  }, [score, maxScore, animateProp]);

  const percentage = (animatedScore / maxScore) * 100;
  const gradient = getScoreGradient(score);

  return (
    <div className={cn('flex items-center gap-4', className)}>
      <div className="flex-1">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm text-gray-400 font-medium">{label}</span>
          {showValue && (
            <span className={cn('text-sm font-semibold', getScoreColor(score))}>
              {formatScore(score)}
            </span>
          )}
        </div>
        <div className="w-full h-2 bg-navy-700 rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-700 ease-out',
              gradient.replace('from-', 'bg-').replace('to-', '')
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </div>
  );
}
