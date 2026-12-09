import { motion } from 'framer-motion';
import {
  Eye,
  FileSearch,
  PackageCheck,
  Sparkles,
  ShieldCheck,
  BellRing,
  Cpu,
  ArrowRight,
} from 'lucide-react';
import { AgentCardState } from '../types';

const NODES = [
  { key: 'image_intelligence', title: '1. Image Intelligence', sub: 'Gemini Vision / Metadata', icon: Eye, color: 'from-blue-500 to-cyan-400' },
  { key: 'lost_item_analysis', title: '2. Lost Item Analysis', sub: 'Context & Keyword NLP', icon: FileSearch, color: 'from-indigo-500 to-blue-400' },
  { key: 'found_item_analysis', title: '3. Found Item Analysis', sub: 'Safeguarded Profiling', icon: PackageCheck, color: 'from-violet-500 to-indigo-400' },
  { key: 'intelligent_matching', title: '4. Intelligent Matching', sub: 'Weighted Score Matrix', icon: Sparkles, color: 'from-purple-500 to-violet-400' },
  { key: 'ownership_verification', title: '5. Ownership Verification', sub: 'Private Challenge Gate', icon: ShieldCheck, color: 'from-emerald-500 to-teal-400' },
  { key: 'notification_recovery', title: '6. Notification & Recovery', sub: 'SSE Alerts & Handover', icon: BellRing, color: 'from-sky-500 to-blue-400' },
];

export function AgentCollaborationGraph({ agents }: { agents?: AgentCardState[] }) {
  const statusMap = new Map((agents || []).map((a) => [a.agent_key, a.status]));

  return (
    <div className="glass-card rounded-2xl p-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500/25 to-violet-500/25 border border-blue-400/30">
            <Cpu className="h-5 w-5 text-blue-300" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-white">Central Multi-Agent Orchestration Pipeline</h3>
            <p className="text-xs text-slate-400">
              Structured JSON handoffs flow sequentially and asynchronously through the central orchestrator
            </p>
          </div>
        </div>
        <span className="rounded-full border border-blue-400/30 bg-blue-500/10 px-3 py-1 font-mono text-[11px] text-blue-300">
          6 Autonomous Agents Connected
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
        {NODES.map((node, index) => {
          const Icon = node.icon;
          const liveStatus = statusMap.get(node.key) || 'Idle';
          const isActive = liveStatus === 'Processing';
          return (
            <motion.div
              key={node.key}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.06 }}
              className="relative flex flex-col justify-between rounded-xl border border-white/10 bg-slate-900/70 p-3.5 hover:border-blue-400/40 transition"
            >
              <div className="flex items-center justify-between gap-2">
                <div className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${node.color} text-white shadow`}>
                  <Icon className="h-4 w-4" />
                </div>
                <span
                  className={`h-2 w-2 rounded-full ${
                    isActive
                      ? 'bg-blue-400 animate-ping'
                      : liveStatus === 'Completed'
                      ? 'bg-emerald-400'
                      : liveStatus === 'Needs Attention'
                      ? 'bg-amber-400'
                      : 'bg-slate-500'
                  }`}
                  title={liveStatus}
                />
              </div>

              <div className="mt-3">
                <p className="text-xs font-semibold text-white">{node.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-400">{node.sub}</p>
              </div>

              {index < NODES.length - 1 && (
                <div className="mt-2 hidden lg:flex items-center justify-end text-slate-500">
                  <ArrowRight className="h-3.5 w-3.5 text-blue-400/60" />
                </div>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
