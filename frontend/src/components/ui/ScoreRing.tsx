'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { cn, formatScore, getScoreColor } from '@/lib/utils';

interface ScoreRingProps {
  score: number;
  size?: number;
  strokeWidth?: number;
  showLabel?: boolean;
  label?: string;
  className?: string;
  animateProp?: boolean;
}

function getScoreHexGradient(score: number): [string, string] {
  if (score >= 70) return ['#22c55e', '#10b981'];
  if (score >= 40) return ['#eab308', '#f59e0b'];
  return ['#ef4444', '#f97316'];
}

export default function ScoreRing({
  score,
  size = 120,
  strokeWidth = 8,
  showLabel = true,
  label,
  className,
  animateProp = true,
}: ScoreRingProps) {
  const gradientId = useId();
  const [animatedScore, setAnimatedScore] = useState(animateProp ? 0 : score);
  const currentScoreRef = useRef(animatedScore);
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (animatedScore / 100) * circumference;

  useEffect(() => {
    if (!animateProp) {
      currentScoreRef.current = score;
      setAnimatedScore(score);
      return;
    }

    const duration = 1000;
    const startTime = Date.now();
    const startScore = currentScoreRef.current;
    let rafId = 0;

    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = startScore + (score - startScore) * eased;
      currentScoreRef.current = current;
      setAnimatedScore(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [score, animateProp]);

  const [startColor, endColor] = getScoreHexGradient(score);

  return (
    <div className={cn('relative flex items-center justify-center', className)}>
      <svg width={size} height={size} className="-rotate-90">
        {/* Background ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-navy-700"
        />
        {/* Score ring */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-1000"
        />
        {/* Gradient definition */}
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={startColor} />
            <stop offset="100%" stopColor={endColor} />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={cn('text-3xl font-bold', getScoreColor(score))}>
          {formatScore(animatedScore)}
        </span>
        {showLabel && label && (
          <span className="text-xs text-gray-500 mt-1">{label}</span>
        )}
      </div>
    </div>
  );
}
