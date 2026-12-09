import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Sparkles, UserCheck, ArrowRight } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { AgentExecutionEvent } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface DemoInfo {
  gemini_configured: boolean;
  accounts: Array<{ label: string; email: string; role: string }>;
  scenarios: Array<{ id: string; title: string; category: string; summary: string }>;
}

export function DemoModePage() {
  const { demoLogin } = useAuth();
  const navigate = useNavigate();
  const [info, setInfo] = useState<DemoInfo | null>(null);
  const [running, setRunning] = useState(false);
  const [liveResult, setLiveResult] = useState<{
    mode_label: string;
    lost_workflow: { executions: AgentExecutionEvent[]; matches: Array<{ overall_score: number }> };
  } | null>(null);

  useEffect(() => {
    apiRequest<DemoInfo>('/demo/info').then(setInfo).catch(() => {});
  }, []);

  const handleRunLive = async () => {
    setRunning(true);
    try {
      const res = await apiRequest<{
        mode_label: string;
        lost_workflow: { executions: AgentExecutionEvent[]; matches: Array<{ overall_score: number }> };
      }>('/demo/run-live', { method: 'POST' });
      setLiveResult(res);
    } finally {
      setRunning(false);
    }
  };

  const handleSwitchAccount = async (email: string, role: string) => {
    await demoLogin(email);
    navigate(role === 'admin' ? '/admin' : '/matches');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-semibold text-violet-300 border border-violet-500/30">
            <Sparkles className="h-3.5 w-3.5" /> Hackathon Judge Walkthrough
          </span>
          <h1 className="mt-2 text-3xl font-bold text-white">Interactive Demo Mode</h1>
          <p className="mt-1 text-sm text-slate-400">
            Test all 6 autonomous AI agents, realistic campus scenarios, and supervised verification with zero setup.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunLive}
          disabled={running}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-xl shadow-blue-600/25 hover:opacity-95 disabled:opacity-50"
        >
          <Play className="h-4 w-4" />
          {running ? 'Executing 6-Agent Workflow...' : 'Run Live AI Demo'}
        </button>
      </div>

      {liveResult && (
        <div className="glass-card rounded-2xl border-blue-500/40 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-white">Live Workflow Output</h2>
            <span className="rounded-full bg-blue-500/15 px-3 py-1 font-mono text-[11px] text-blue-300">
              {liveResult.mode_label}
            </span>
          </div>
          <div className="space-y-2">
            {liveResult.lost_workflow.executions.map((ex) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/60 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{ex.agent_name}:</span>{' '}
                  <span className="text-slate-300">{ex.output_summary}</span>
                </div>
                <StatusBadge status={ex.status} />
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate('/command-center')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:underline"
          >
            Inspect in AI Command Center <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 3 REALISTIC SCENARIOS */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {(info?.scenarios || []).map((sc) => (
          <div key={sc.id} className="glass-card rounded-2xl p-5 space-y-2">
            <span className="rounded bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-300">
              {sc.category}
            </span>
            <h3 className="text-sm font-semibold text-white">{sc.title}</h3>
            <p className="text-xs leading-relaxed text-slate-400">{sc.summary}</p>
          </div>
        ))}
      </div>

      {/* ONE-CLICK DEMO ACCOUNTS */}
      <div className="glass-card rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-emerald-400" />
          <h2 className="text-lg font-semibold text-white">One-Click Demo Persona Switcher</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(info?.accounts || []).map((acc) => (
            <button
              key={acc.email}
              type="button"
              onClick={() => handleSwitchAccount(acc.email, acc.role)}
              className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/70 p-4 text-left transition hover:border-blue-400/50"
            >
              <div>
                <p className="text-sm font-semibold text-white">{acc.label}</p>
                <p className="text-xs text-slate-400">{acc.email}</p>
              </div>
              <span className="rounded-lg bg-blue-500/15 px-2.5 py-1 text-xs font-semibold text-blue-300">
                Sign In →
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
