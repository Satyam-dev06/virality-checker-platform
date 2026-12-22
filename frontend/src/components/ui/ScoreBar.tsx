'use client';

import { useEffect, useRef, useState } from 'react';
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
  const [animatedScore, setAnimatedScore] = useState(animateProp ? 0 : score);
  const currentScoreRef = useRef(animatedScore);

  useEffect(() => {
    if (!animateProp) {
      currentScoreRef.current = score;
      setAnimatedScore(score);
      return;
    }

    const duration = 800;
    const startTime = Date.now();
    const startScore = currentScoreRef.current;
    let rafId = 0;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.min(startScore + (score - startScore) * eased, maxScore);
      currentScoreRef.current = current;
      setAnimatedScore(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [score, maxScore, animateProp]);

  const percentage = maxScore > 0 ? Math.min(100, Math.max(0, (animatedScore / maxScore) * 100)) : 0;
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
              'h-full rounded-full transition-all duration-700 ease-out bg-gradient-to-r',
              gradient
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    </div>
  );
}
