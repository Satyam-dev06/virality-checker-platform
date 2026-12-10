'use client';

import { useCallback, useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import { checkApiHealth, getApiBaseUrl } from '@/lib/api';
import { AlertTriangle, Database, Cloud, Key, Eye, Activity, RefreshCw } from 'lucide-react';
import Link from 'next/link';

export default function SettingsPage() {
  const [apiStatus, setApiStatus] = useState<'checking' | 'reachable' | 'unreachable'>('checking');

  const runHealthCheck = useCallback(async () => {
    setApiStatus('checking');
    const ok = await checkApiHealth();
    setApiStatus(ok ? 'reachable' : 'unreachable');
  }, []);

  useEffect(() => {
    void runHealthCheck();
  }, [runHealthCheck]);
  return (
    <div className="max-w-3xl mx-auto">
      <Header
        title="Settings"
        description="Configure your Virality Checker platform settings."
      />

      <div className="space-y-6">
        {/* Prototype Notice */}
        <div className="p-4 rounded-xl bg-yellow-500/5 border border-yellow-500/20">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-yellow-400 mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-sm text-yellow-400 font-medium">Development Mode</p>
              <p className="text-sm text-gray-400 mt-1 leading-relaxed">
                This is a prototype/demo build. Authentication, live data integrations, and ML model training are not yet implemented.
              </p>
            </div>
          </div>
        </div>

        {/* Backend API Diagnostic Status */}
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Activity size={20} className="text-accent-purple" />
              Backend API Status (Diagnostic)
            </h3>
            <button
              type="button"
              onClick={() => void runHealthCheck()}
              disabled={apiStatus === 'checking'}
              className="btn-secondary flex items-center gap-1.5 text-xs py-1.5 px-3 disabled:opacity-50"
            >
              <RefreshCw size={14} className={apiStatus === 'checking' ? 'animate-spin' : ''} />
              Check
            </button>
          </div>
          <div className="flex items-center justify-between p-3 rounded-xl bg-navy-800 border border-navy-700 text-sm">
            <span className="text-gray-400 font-mono text-xs">{getApiBaseUrl()}/api/health</span>
            <span
              className={
                apiStatus === 'reachable'
                  ? 'text-green-400 font-medium'
                  : apiStatus === 'unreachable'
                  ? 'text-red-400 font-medium'
                  : 'text-gray-400'
              }
            >
              {apiStatus === 'checking'
                ? 'Checking…'
                : apiStatus === 'reachable'
                ? 'Reachable'
                : 'Unreachable'}
            </span>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            Diagnostic check only. Content Analyzer and Analysis History connect to this Fastify API.
          </p>
        </div>

        {/* Environment Section */}
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Key size={20} className="text-accent-purple" />
            Environment Variables
          </h3>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between p-3 rounded-xl bg-navy-800 border border-navy-700">
              <span className="text-gray-400">NEXT_PUBLIC_API_URL</span>
              <span className="text-gray-500">Backend Fastify API base URL</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-navy-800 border border-navy-700">
              <span className="text-gray-400">DATABASE_URL (backend)</span>
              <span className="text-gray-500">PostgreSQL connection string</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-navy-800 border border-navy-700">
              <span className="text-gray-400">REDIS_URL (planned)</span>
              <span className="text-gray-500">Redis cache connection</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-navy-800 border border-navy-700">
              <span className="text-gray-400">ML_SERVICE_URL (planned)</span>
              <span className="text-gray-500">FastAPI ML service endpoint</span>
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            Copy <code className="text-accent-purple">.env.example</code> to <code className="text-accent-purple">.env.local</code> (frontend) and <code className="text-accent-purple">backend/.env</code> (backend).
          </p>
        </div>

        {/* Database Section */}
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Database size={20} className="text-accent-blue" />
            Database
          </h3>
          <p className="text-sm text-gray-400">
            PostgreSQL with Prisma ORM. Content Virality Analyzer results and Analysis History are persisted in the <code className="text-gray-300">analyses</code> table.
          </p>
          <div className="mt-3 p-3 rounded-xl bg-navy-800 border border-navy-700">
            <p className="text-xs text-gray-500">
              Dashboard charts, Content Ideas, Trend Intelligence, and Startup Analyzer still use prototype demo data; versioned Prisma migrations and user accounts are planned for upcoming increments.
            </p>
          </div>
        </div>

        {/* ML Service Section */}
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Cloud size={20} className="text-accent-cyan" />
            ML Service
          </h3>
          <p className="text-sm text-gray-400">
            Planned Python FastAPI service with XGBoost, Sentence Transformers, and scikit-learn.
          </p>
          <div className="mt-3 p-3 rounded-xl bg-navy-800 border border-navy-700">
            <p className="text-xs text-gray-500">
              ML service is not yet built or trained. The shared heuristic scoring engine provides prototype estimates only.
            </p>
          </div>
        </div>

        {/* Security Notice */}
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
            <Eye size={20} className="text-green-400" />
            Security Notes
          </h3>
          <ul className="space-y-2 text-sm text-gray-400">
            <li>• Keep all secrets in environment variables — never in code</li>
            <li>• API keys are not exposed to the frontend</li>
            <li>• CORS must be configured for production domains</li>
            <li>• Rate limiting and request size limits are configured</li>
            <li>• Authentication required before exposing private user data</li>
          </ul>
        </div>

        {/* Quick Links */}
        <div className="card">
          <h3 className="text-lg font-semibold text-white mb-4">Quick Links</h3>
          <div className="grid grid-cols-2 gap-3">
            <Link
              href="/analyze"
              className="p-4 rounded-xl bg-navy-800 border border-navy-700 text-center hover:border-accent-purple/30 transition-colors"
            >
              <p className="text-white font-medium text-sm">Content Analyzer</p>
              <p className="text-xs text-gray-500 mt-1">Analyze virality potential</p>
            </Link>
            <Link
              href="/ideas"
              className="p-4 rounded-xl bg-navy-800 border border-navy-700 text-center hover:border-yellow-500/30 transition-colors"
            >
              <p className="text-white font-medium text-sm">Content Ideas</p>
              <p className="text-xs text-gray-500 mt-1">Generate 10 ideas</p>
            </Link>
            <Link
              href="/trends"
              className="p-4 rounded-xl bg-navy-800 border border-navy-700 text-center hover:border-cyan-500/30 transition-colors"
            >
              <p className="text-white font-medium text-sm">Trend Intelligence</p>
              <p className="text-xs text-gray-500 mt-1">Discover trends</p>
            </Link>
            <Link
              href="/startup"
              className="p-4 rounded-xl bg-navy-800 border border-navy-700 text-center hover:border-green-500/30 transition-colors"
            >
              <p className="text-white font-medium text-sm">Startup Analyzer</p>
              <p className="text-xs text-gray-500 mt-1">Analyze business ideas</p>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
