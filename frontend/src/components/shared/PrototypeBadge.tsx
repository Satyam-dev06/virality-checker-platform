import { AlertTriangle } from 'lucide-react';

export default function PrototypeBadge({ className }: { className?: string }) {
  return (
    <div
      className={`flex items-center gap-2 px-3 py-1.5 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-xs font-medium ${className || ''}`}
    >
      <AlertTriangle size={14} />
      <span>Prototype estimate</span>
    </div>
  );
}
