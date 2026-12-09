import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ShieldAlert,
  Sliders,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { AgentExecutionEvent, RecoveryRecord, User } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { ConfidenceBadge } from '../components/ConfidenceBadge';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';

interface AdminOverview {
  metrics: {
    total_users: number;
    total_lost_reports: number;
    total_found_reports: number;
    potential_matches: number;
    items_recovered: number;
    pending_verifications: number;
    suspicious_cases: number;
    active_ai_agents: number;
  };
  weights: {
    image: number;
    description: number;
    category: number;
    location: number;
    time: number;
  };
  recent_activities: AgentExecutionEvent[];
}

const ADMIN_EVENTS = ['stats_updated', 'match_updated', 'recovery_updated', 'item_reported', 'agent_execution'] as const;

export function AdminDashboardPage() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [recoveries, setRecoveries] = useState<RecoveryRecord[]>([]);
  const [weights, setWeights] = useState({ image: 0.35, description: 0.25, category: 0.15, location: 0.15, time: 0.1 });
  const [weightMsg, setWeightMsg] = useState('');

  const loadAll = useCallback(async () => {
    const [ov, usr, rec] = await Promise.all([
      apiRequest<AdminOverview>('/admin/overview'),
      apiRequest<{ users: User[] }>('/admin/users'),
      apiRequest<{ recoveries: RecoveryRecord[] }>('/admin/recoveries'),
    ]);
    setOverview(ov);
    setWeights(ov.weights);
    setUsers(usr.users);
    setRecoveries(rec.recoveries);
  }, []);

  useEffect(() => {
    loadAll().catch(() => {});
  }, [loadAll]);

  useRealtimeRefresh([...ADMIN_EVENTS], loadAll);

  const handleApprove = async (matchId: number) => {
    await apiRequest(`/admin/recoveries/${matchId}/approve`, { method: 'POST', body: JSON.stringify({}) });
    await loadAll();
  };

  const handleReject = async (matchId: number) => {
    await apiRequest(`/admin/recoveries/${matchId}/reject`, { method: 'POST', body: JSON.stringify({}) });
    await loadAll();
  };

  const handleToggleSuspend = async (userId: number) => {
    await apiRequest(`/admin/users/${userId}/toggle-suspend`, { method: 'PATCH' });
    await loadAll();
  };

  const handleSaveWeights = async (e: FormEvent) => {
    e.preventDefault();
    setWeightMsg('');
    try {
      await apiRequest('/admin/weights', {
        method: 'PUT',
        body: JSON.stringify(weights),
      });
      setWeightMsg('Matching weights updated.');
    } catch (err) {
      setWeightMsg((err as Error).message);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      <div>
        <span className="rounded-full border border-violet-500/30 bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-300">
          Administrator Governance Console
        </span>
        <h1 className="mt-2 text-3xl font-bold text-white">Campus Recovery Oversight</h1>
        <p className="mt-1 text-sm text-slate-400">
          Review verification outcomes, approve supervised handovers, configure AI scoring weights, and audit user safety.
        </p>
      </div>

      {/* KPI GRID */}
      {overview && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[
            { label: 'Registered Users', val: overview.metrics.total_users, color: 'text-white' },
            { label: 'Lost Reports', val: overview.metrics.total_lost_reports, color: 'text-rose-300' },
            { label: 'Found Reports', val: overview.metrics.total_found_reports, color: 'text-emerald-300' },
            { label: 'Potential Matches', val: overview.metrics.potential_matches, color: 'text-blue-300' },
            { label: 'Items Recovered', val: overview.metrics.items_recovered, color: 'text-emerald-400' },
            { label: 'Pending Verifications', val: overview.metrics.pending_verifications, color: 'text-amber-300' },
            { label: 'Suspicious Flags', val: overview.metrics.suspicious_cases, color: 'text-red-400' },
            { label: 'Active AI Agents', val: overview.metrics.active_ai_agents, color: 'text-violet-300' },
          ].map((k) => (
            <div key={k.label} className="glass-card rounded-2xl p-4">
              <p className={`text-2xl font-bold ${k.color}`}>{k.val}</p>
              <p className="mt-0.5 text-xs text-slate-400">{k.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* RECOVERY & HANDOVER QUEUE */}
      <div className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-blue-400" />
          <h2 className="text-lg font-semibold text-white">Verification &amp; Recovery Approval Queue</h2>
        </div>

        {recoveries.length === 0 ? (
          <p className="text-xs text-slate-400 py-4">No recovery records queued yet.</p>
        ) : (
          <div className="space-y-4">
            {recoveries.map((r) => (
              <div key={r.id} className="rounded-xl border border-white/10 bg-slate-900/60 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">{r.lost_item_name}</span>
                    <ConfidenceBadge level={r.confidence_level} score={r.overall_score} />
                    <StatusBadge status={r.status} />
                  </div>

                  {r.status !== 'recovered' && r.status !== 'rejected' && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleApprove(r.match_id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve Handover &amp; Recover
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReject(r.match_id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/10"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 text-xs text-slate-300 sm:grid-cols-3">
                  <div>
                    Claimant: <span className="text-white">{r.claimant_name}</span> ({r.claimant_student_id})
                  </div>
                  <div>
                    Finder: <span className="text-white">{r.finder_name}</span>
                  </div>
                  <div>
                    Desk: <span className="text-slate-200">{r.handover_location}</span>
                  </div>
                </div>

                <div className="rounded-lg border border-white/5 bg-slate-950/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Audit Trail</p>
                  <div className="mt-1.5 space-y-1 text-[11px] text-slate-300">
                    {r.audit_trail.map((step, idx) => (
                      <div key={idx}>
                        <span className="font-mono text-blue-400">{new Date(step.timestamp).toLocaleString()}</span> ·{' '}
                        <span className="font-semibold text-white">{step.actor}:</span> {step.action}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CONFIGURABLE WEIGHTS & USER MANAGEMENT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form onSubmit={handleSaveWeights} className="glass-card rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-violet-400" />
            <h2 className="text-base font-semibold text-white">Matching Algorithm Weights</h2>
          </div>
          <p className="text-xs text-slate-400">Must sum to 1.00 (100%).</p>

          {(['image', 'description', 'category', 'location', 'time'] as const).map((field) => (
            <div key={field} className="flex items-center justify-between gap-3">
              <label htmlFor={`weight-${field}`} className="text-xs capitalize text-slate-300">
                {field}
              </label>
              <input
                id={`weight-${field}`}
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={weights[field]}
                onChange={(e) => setWeights({ ...weights, [field]: Number.parseFloat(e.target.value) || 0 })}
                className="w-24 rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1 text-right font-mono text-xs text-white"
              />
            </div>
          ))}

          {weightMsg && <p className="text-xs text-blue-300">{weightMsg}</p>}
          <button
            type="submit"
            className="w-full rounded-xl bg-blue-600 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            Save Scoring Weights
          </button>
        </form>

        <div className="glass-card rounded-2xl p-6 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-blue-400" />
            <h2 className="text-base font-semibold text-white">User Directory ({users.length})</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Department</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-white">{u.full_name}</p>
                      <p className="text-[11px] text-slate-400">{u.email}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">{u.department}</td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded bg-white/5 px-2 py-0.5 uppercase text-[10px] text-blue-300">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          onClick={() => handleToggleSuspend(u.id)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                            u.is_suspended
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {u.is_suspended ? 'Reinstate' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* RECENT AI LOGS */}
      {overview && (
        <div className="glass-card rounded-2xl p-6">
          <div className="mb-3 flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Recent AI Execution Audit Logs</h2>
          </div>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {overview.recent_activities.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/5 bg-slate-900/50 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{a.agent_name}</span>{' '}
                  <span className="text-slate-400">— {a.output_summary}</span>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
