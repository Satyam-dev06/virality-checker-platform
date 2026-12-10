'use client';

import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { formatNumber } from '@/lib/utils';
import { ContentPlatform } from '@/types';

interface DataPoint {
  platform: string;
  count: number;
  averageScore: number;
}

interface PlatformBreakdownChartProps {
  data: { platform: ContentPlatform; count: number; averageScore: number }[];
}

const platformLabels: Record<ContentPlatform, string> = {
  'instagram-reels': 'Instagram\nReels',
  'youtube-shorts': 'YouTube\nShorts',
  linkedin: 'LinkedIn',
  x: 'X',
};

const platformColors: Record<ContentPlatform, string> = {
  'instagram-reels': '#ec4899',
  'youtube-shorts': '#ef4444',
  linkedin: '#3b82f6',
  x: '#94a3b8',
};

export default function PlatformBreakdownChart({ data }: PlatformBreakdownChartProps) {
  const chartData: DataPoint[] = data.map((item) => ({
    platform: platformLabels[item.platform],
    count: item.count,
    averageScore: item.averageScore,
  }));

  return (
    <div className="card">
      <h3 className="text-lg font-semibold text-white mb-4">Platform Breakdown</h3>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
            <XAxis
              dataKey="platform"
              tick={{ fill: '#94a3b8', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              interval={0}
            />
            <YAxis
              tick={{ fill: '#94a3b8', fontSize: 12 }}
              tickLine={false}
              axisLine={false}
              width={40}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0f1437',
                border: '1px solid #1c2366',
                borderRadius: '12px',
                padding: '12px',
              }}
              labelStyle={{ color: '#e2e8f0', marginBottom: '4px' }}
              formatter={(value: number, name: string) => {
                if (name === 'count') return [formatNumber(value), 'Analyses'];
                return [value.toFixed(1), 'Avg Score'];
              }}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={40}>
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={platformColors[data[index].platform]}
                  opacity={0.8}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="flex flex-wrap gap-3 mt-4">
        {data.map((item) => (
          <div key={item.platform} className="flex items-center gap-2">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: platformColors[item.platform] }}
            />
            <span className="text-sm text-gray-400">
              {platformLabels[item.platform].replace('\n', ' ')}
            </span>
            <span className="text-sm text-gray-500">
              ({formatNumber(item.count)})
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
