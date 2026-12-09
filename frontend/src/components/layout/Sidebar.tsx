'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Sparkles,
  Lightbulb,
  TrendingUp,
  History,
  Settings,
  Menu,
  ChevronRight,
} from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/analyze', label: 'Content Analyzer', icon: Sparkles },
  { href: '/ideas', label: 'Content Ideas', icon: Lightbulb },
  { href: '/trends', label: 'Trend Intelligence', icon: TrendingUp },
  { href: '/startup', label: 'Startup Analyzer', icon: Lightbulb },
  { href: '/history', label: 'Analysis History', icon: History },
];

const bottomNavItems = [
  { href: '/settings', label: 'Settings', icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile menu button */}
      <button
        className="fixed top-4 left-4 z-50 p-2 rounded-xl bg-navy-800 border border-navy-700 text-gray-400 hover:text-white hover:border-accent-purple/50 transition-all lg:hidden"
        onClick={() => setMobileOpen(true)}
        aria-label="Open navigation menu"
      >
        <Menu size={20} />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 h-full w-72 bg-navy-900 border-r border-navy-700 z-50 transform transition-transform duration-300 lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 p-6 border-b border-navy-700">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-purple to-accent-blue flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Sparkles size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white tracking-tight">
              Virality Checker
            </h1>
            <p className="text-xs text-gray-500">Prototype Demo</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200',
                  isActive
                    ? 'bg-accent-purple/10 text-accent-purple border-l-2 border-accent-purple -ml-[2px]'
                    : 'text-gray-400 hover:text-white hover:bg-navy-800'
                )}
              >
                <Icon
                  size={20}
                  className={cn(
                    'transition-colors',
                    isActive ? 'text-accent-purple' : 'text-gray-500'
                  )}
                />
                <span className="flex-1">{item.label}</span>
                {isActive && <ChevronRight size={16} className="text-accent-purple" />}
              </Link>
            );
          })}
        </nav>

        {/* Bottom section */}
        <div className="p-4 border-t border-navy-700">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200',
                  pathname === item.href
                    ? 'text-accent-purple bg-accent-purple/10'
                    : 'text-gray-400 hover:text-white hover:bg-navy-800'
                )}
              >
                <Icon size={20} className="text-gray-500" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Prototype notice */}
          <div className="mt-4 p-3 rounded-xl bg-navy-800/50 border border-navy-700/50">
            <div className="flex items-start gap-2">
              <span className="text-yellow-500 text-sm mt-0.5">⚠️</span>
              <div>
                <p className="text-xs text-gray-400 font-medium">Prototype Notice</p>
                <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                  All scores shown are demo estimates, not predictions from a trained ML model.
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
