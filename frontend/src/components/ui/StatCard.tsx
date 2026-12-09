import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  icon: LucideIcon;
  iconColor?: string;
  trend?: {
    value: number;
    label: string;
  };
  className?: string;
}

export default function StatCard({
  label,
  value,
  icon: Icon,
  iconColor = 'text-accent-purple',
  trend,
  className,
}: StatCardProps) {
  return (
    <div className={cn('card card-hover', className)}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-400 font-medium mb-1">{label}</p>
          <p className="text-3xl font-bold text-white">{value}</p>
          {trend && (
            <div className={cn(
              'flex items-center gap-1 mt-2 text-sm',
              trend.value >= 0 ? 'text-green-400' : 'text-red-400'
            )}>
              <span>{trend.value >= 0 ? '+' : ''}{trend.value}%</span>
              <span className="text-gray-500">{trend.label}</span>
            </div>
          )}
        </div>
        <div className={cn('p-3 rounded-xl bg-navy-800', iconColor)}>
          <Icon size={24} className="text-white" />
        </div>
      </div>
    </div>
  );
}
