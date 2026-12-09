'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

interface ScoreDistributionChartProps {
  highCount: number;
  mediumCount: number;
  lowCount: number;
  total: number;
}

export default function ScoreDistributionChart({
  highCount,
  mediumCount,
  lowCount,
  total,
}: ScoreDistributionChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const animated = useRef(false);

  const highPct = total > 0 ? (highCount / total) * 100 : 0;
  const mediumPct = total > 0 ? (mediumCount / total) * 100 : 0;

  return (
    <div className="card">
      <h3 className="text-lg font-semibold text-white mb-4">Score Distribution</h3>
      <div className="space-y-3">
        {/* High */}
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400 w-20">High (≥70)</span>
          <div className="flex-1 h-8 bg-navy-700 rounded-lg overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-green-500 to-emerald-500 transition-all duration-1000 ease-out"
              style={{ width: animated ? `${highPct}%` : '0%' }}
            />
          </div>
          <span className="text-sm font-semibold text-green-400 w-16 text-right">
            {highCount}
          </span>
        </div>
        {/* Medium */}
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400 w-20">Medium (40-69)</span>
          <div className="flex-1 h-8 bg-navy-700 rounded-lg overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-yellow-500 to-amber-500 transition-all duration-1000 ease-out"
              style={{ width: animated ? `${mediumPct}%` : '0%' }}
            />
          </div>
          <span className="text-sm font-semibold text-yellow-400 w-16 text-right">
            {mediumCount}
          </span>
        </div>
        {/* Low */}
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-400 w-20">Low (&lt;40)</span>
          <div className="flex-1 h-8 bg-navy-700 rounded-lg overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-red-500 to-orange-500 transition-all duration-1000 ease-out"
              style={{ width: animated ? `${(lowCount / total) * 100 || 0}%` : '0%' }}
            />
          </div>
          <span className="text-sm font-semibold text-red-400 w-16 text-right">
            {lowCount}
          </span>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-6 mt-6 pt-4 border-t border-navy-700">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-green-500 to-emerald-500" />
          <span className="text-xs text-gray-500">High potential</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-yellow-500 to-amber-500" />
          <span className="text-xs text-gray-500">Medium potential</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-gradient-to-r from-red-500 to-orange-500" />
          <span className="text-xs text-gray-500">Low potential</span>
        </div>
      </div>
    </div>
  );
}
