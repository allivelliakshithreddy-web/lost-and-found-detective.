import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  BellRing,
  Clock,
  Cpu,
  Eye,
  FileSearch,
  PackageCheck,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { AgentCardState, AgentExecutionEvent } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { AgentCollaborationGraph } from '../components/AgentCollaborationGraph';
import { useRealtime } from '../contexts/RealtimeContext';

const AGENT_ICONS: Record<string, typeof Eye> = {
  image_intelligence: Eye,
  lost_item_analysis: FileSearch,
  found_item_analysis: PackageCheck,
  intelligent_matching: Sparkles,
  ownership_verification: ShieldCheck,
  notification_recovery: BellRing,
};

export function CommandCenterPage() {
  const [agents, setAgents] = useState<AgentCardState[]>([]);
  const [executions, setExecutions] = useState<AgentExecutionEvent[]>([]);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [runningDemo, setRunningDemo] = useState(false);
  const [filterKey, setFilterKey] = useState<string>('all');
  const { connected: liveConnected, subscribe } = useRealtime();

  const fetchData = useCallback(async () => {
    const [statusRes, execRes] = await Promise.all([
      apiRequest<{ gemini_configured: boolean; agents: AgentCardState[] }>('/agents/status'),
      apiRequest<{ executions: AgentExecutionEvent[] }>('/agents/executions?limit=40'),
    ]);
    setAgents(statusRes.agents);
    setGeminiConfigured(statusRes.gemini_configured);
    setExecutions(execRes.executions);
  }, []);

  useEffect(() => {
    fetchData().catch(() => {});

    return subscribe(['agent_execution'], (payload) => {
      const incoming = payload.data as unknown as AgentExecutionEvent;
      if (!incoming || !incoming.agent_key) return;

      setExecutions((prev) => {
        const exists = prev.some((e) => e.id === incoming.id);
        if (exists) {
          return prev.map((e) => (e.id === incoming.id ? incoming : e));
        }
        return [incoming, ...prev].slice(0, 50);
      });

      setAgents((prev) =>
        prev.map((a) =>
          a.agent_key === incoming.agent_key
            ? {
                ...a,
                status: incoming.status,
                assigned_task: incoming.assigned_task,
                last_execution_time: incoming.completed_at || incoming.started_at,
                execution_result: incoming.output_summary || a.execution_result,
                execution_mode: incoming.execution_mode,
                duration_ms: incoming.duration_ms,
                total_runs: incoming.status === 'Processing' ? a.total_runs + 1 : a.total_runs,
              }
            : a
        )
      );
    });
  }, [fetchData, subscribe]);

  const handleRunLiveDemo = async () => {
    setRunningDemo(true);
    try {
      await apiRequest('/demo/run-live', { method: 'POST' });
      await fetchData();
    } finally {
      setRunningDemo(false);
    }
  };

  const visibleExecutions =
    filterKey === 'all' ? executions : executions.filter((e) => e.agent_key === filterKey);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* HEADER */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/30 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-300">
              <span className={`h-2 w-2 rounded-full ${liveConnected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`} />
              {liveConnected ? 'Live Telemetry Stream Connected' : 'Connecting Stream...'}
            </span>
            <span className="rounded-full border border-white/10 bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
              {geminiConfigured ? 'Gemini AI Active' : 'Fallback Metadata Mode (No GEMINI_API_KEY)'}
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">AI Detective Command Center</h1>
          <p className="mt-1 text-sm text-slate-400">
            Real-time status, structured execution logs, and orchestration flow of all 6 autonomous agents.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-900/80 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/5"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
          <button
            type="button"
            disabled={runningDemo}
            onClick={handleRunLiveDemo}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 hover:opacity-95 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            {runningDemo ? 'Running 6-Agent Pipeline...' : 'Run Live AI Demo'}
          </button>
        </div>
      </div>

      {/* 6 AGENT CARDS */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {agents.map((agent, i) => {
          const Icon = AGENT_ICONS[agent.agent_key] || Cpu;
          const isProcessing = agent.status === 'Processing';

          return (
            <motion.div
              key={agent.agent_key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className={`glass-card rounded-2xl p-5 transition ${
                isProcessing ? 'border-blue-400/60 shadow-lg shadow-blue-500/15' : 'hover:border-white/20'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600/25 to-violet-600/25 border border-blue-400/30 text-blue-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-white">{agent.agent_name}</h2>
                    <p className="text-[11px] text-slate-400">{agent.role}</p>
                  </div>
                </div>
                <StatusBadge status={agent.status} />
              </div>

              <div className="mt-4 space-y-2 rounded-xl border border-white/5 bg-slate-950/60 p-3 text-xs">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Assigned Task
                  </span>
                  <p className="mt-0.5 text-slate-200 line-clamp-2">{agent.assigned_task}</p>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Latest Execution Result
                  </span>
                  <p className="mt-0.5 text-slate-300 line-clamp-2">{agent.execution_result}</p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-blue-400" />
                  {agent.last_execution_time
                    ? new Date(agent.last_execution_time).toLocaleTimeString()
                    : 'Never'}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  {agent.total_runs} runs · {agent.execution_mode}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* COLLABORATION GRAPH */}
      <AgentCollaborationGraph agents={agents} />

      {/* LIVE ACTIVITY TIMELINE */}
      <div className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-400" />
            <h2 className="text-lg font-semibold text-white">Live Execution Activity Timeline</h2>
          </div>

          <select
            aria-label="Filter timeline by AI agent"
            value={filterKey}
            onChange={(e) => setFilterKey(e.target.value)}
            className="rounded-lg border border-white/10 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 outline-none"
          >
            <option value="all">All 6 Agents</option>
            {agents.map((a) => (
              <option key={a.agent_key} value={a.agent_key}>
                {a.agent_name}
              </option>
            ))}
          </select>
        </div>

        <div aria-live="polite" className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
          {visibleExecutions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No execution events recorded yet. Submit a report or click "Run Live AI Demo".
            </p>
          ) : (
            visibleExecutions.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col gap-1.5 rounded-xl border border-white/10 bg-slate-900/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] text-blue-400">
                      {new Date(ev.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                    <span className="text-xs font-semibold text-white">{ev.agent_name}</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {ev.workflow_run_id}
                    </span>
                    {Boolean(ev.is_demo) && (
                      <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[10px] text-violet-300">DEMO</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-300">{ev.output_summary || ev.assigned_task}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {ev.duration_ms !== null && (
                    <span className="font-mono text-[10px] text-slate-500">{ev.duration_ms}ms</span>
                  )}
                  <StatusBadge status={ev.status} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
