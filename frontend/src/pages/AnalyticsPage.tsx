import { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';

interface AnalyticsData {
  data_scope: string;
  summary: {
    lost_reports: number;
    found_reports: number;
    recovered_items: number;
    recovery_percentage: number;
    avg_recovery_hours: number;
    avg_ai_match_score: number;
    total_matches_evaluated: number;
  };
  data_breakdown: {
    demo: { lost: number; found: number };
    live: { lost: number; found: number };
  };
  categories: Array<{ category: string; count: number }>;
  locations: Array<{ location: string; count: number }>;
  confidence_distribution: Array<{ level: string; count: number }>;
  monthly_trends: Array<{ month: string; lost: number; found: number; recovered: number }>;
}

const PIE_COLORS = ['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b'];

const ANALYTICS_EVENTS = ['stats_updated', 'recovery_updated', 'match_updated'] as const;

export function AnalyticsPage() {
  const [scope, setScope] = useState<'all' | 'demo' | 'live'>('all');
  const [data, setData] = useState<AnalyticsData | null>(null);

  const loadAnalytics = useCallback(() => {
    apiRequest<AnalyticsData>(`/analytics/overview?data_scope=${scope}`)
      .then(setData)
      .catch(() => {});
  }, [scope]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  useRealtimeRefresh([...ANALYTICS_EVENTS], loadAnalytics);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-300 border border-blue-400/25">
            <BarChart3 className="h-3.5 w-3.5" /> Live SQLite Telemetry
          </span>
          <h1 className="mt-2 text-3xl font-bold text-white">Analytics &amp; Campus Insights</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real database metrics clearly distinguishing seeded Demo cases from live user submissions.
          </p>
        </div>

        <div className="flex rounded-xl border border-white/10 bg-slate-900/80 p-1 text-xs">
          {(['all', 'demo', 'live'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setScope(s)}
              className={`rounded-lg px-3 py-1.5 font-medium capitalize transition ${
                scope === s ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {s === 'all' ? 'All Records' : s === 'demo' ? 'Demo Data Only' : 'Live User Data'}
            </button>
          ))}
        </div>
      </div>

      {data && (
        <>
          <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 px-4 py-3 text-xs text-slate-300 flex flex-wrap items-center justify-between gap-2">
            <span>
              Data Transparency: <strong className="text-white">{data.data_breakdown.demo.lost + data.data_breakdown.demo.found}</strong> demo reports &amp;{' '}
              <strong className="text-emerald-300">{data.data_breakdown.live.lost + data.data_breakdown.live.found}</strong> live user reports in SQLite.
            </span>
            <span className="font-mono text-blue-300">
              Avg AI Match Score: {data.summary.avg_ai_match_score}% ({data.summary.total_matches_evaluated} pairs)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="glass-card rounded-2xl p-5">
              <p className="text-2xl font-bold text-white">
                {data.summary.lost_reports} / {data.summary.found_reports}
              </p>
              <p className="mt-1 text-xs text-slate-400">Lost vs Found Reports</p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-2xl font-bold text-emerald-400">{data.summary.recovery_percentage}%</p>
              <p className="mt-1 text-xs text-slate-400">Successful Recovery Rate</p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-2xl font-bold text-blue-400">{data.summary.avg_recovery_hours} hrs</p>
              <p className="mt-1 text-xs text-slate-400">Average Recovery Time</p>
            </div>
            <div className="glass-card rounded-2xl p-5">
              <p className="text-2xl font-bold text-violet-400">{data.summary.avg_ai_match_score}%</p>
              <p className="mt-1 text-xs text-slate-400">AI Matching Performance</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="glass-card rounded-2xl p-6">
              <h2 className="mb-4 text-base font-semibold text-white">Most Commonly Reported Categories</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.categories}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                    <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6">
              <h2 className="mb-4 text-base font-semibold text-white">AI Match Confidence Distribution</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.confidence_distribution}
                      dataKey="count"
                      nameKey="level"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      label
                    >
                      {data.confidence_distribution.map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6">
              <h2 className="mb-4 text-base font-semibold text-white">Most Active Campus Locations</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.locations} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis type="number" stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                    <YAxis dataKey="location" type="category" width={150} stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                    <Bar dataKey="count" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-card rounded-2xl p-6">
              <h2 className="mb-4 text-base font-semibold text-white">Monthly Recovery Trends</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.monthly_trends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="lost" stroke="#f43f5e" strokeWidth={2} />
                    <Line type="monotone" dataKey="found" stroke="#3b82f6" strokeWidth={2} />
                    <Line type="monotone" dataKey="recovered" stroke="#10b981" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
