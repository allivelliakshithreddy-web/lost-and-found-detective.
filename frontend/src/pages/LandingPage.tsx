import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  Lock,
  Search,
  Sparkles,
  Upload,
  Zap,
  ShieldCheck,
  MapPin,
  Quote,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { AgentCardState } from '../types';
import { AgentCollaborationGraph } from '../components/AgentCollaborationGraph';
import { ConfidenceBadge } from '../components/ConfidenceBadge';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import { useRealtime } from '../contexts/RealtimeContext';

interface PublicShowcaseData {
  stats: {
    recovered_items: number;
    successful_matches: number;
    active_reports: number;
    total_reports: number;
  };
  recent_recovered: Array<{
    id: number;
    item_name: string;
    category: string;
    last_known_location: string;
    handover_location: string;
    image_path: string | null;
    overall_score: number;
    confidence_level: 'Very Strong Match' | 'Strong Match' | 'Possible Match' | 'Weak Match';
    recovered_at: string;
    is_demo: number;
  }>;
}

function AnimatedStat({ label, value, accent }: { label: string; value: number; accent: string }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frame = 0;
    const steps = 20;
    const timer = setInterval(() => {
      frame++;
      setDisplay(Math.round((value * frame) / steps));
      if (frame >= steps) clearInterval(timer);
    }, 25);
    return () => clearInterval(timer);
  }, [value]);

  return (
    <div className="glass-card rounded-2xl p-5">
      <p className={`text-3xl font-extrabold tracking-tight ${accent}`}>{display}</p>
      <p className="mt-1 text-xs font-medium text-slate-400">{label}</p>
    </div>
  );
}

const DEMO_TESTIMONIALS = [
  {
    quote:
      'My AirPods Pro fell out in the Central Library. Within 40 minutes of filing a report, the AI Detective matched a found case, asked me about the tiny sticker inside the lid, and Security handed them back.',
    author: 'Liam P.',
    role: 'Electrical Engineering · DEMO TESTIMONIAL',
  },
  {
    quote:
      'Someone turned in my university ID card without knowing my dorm. The verification workflow kept my student ID private while confirming ownership immediately.',
    author: 'Maya L.',
    role: 'Computer Science · DEMO TESTIMONIAL',
  },
  {
    quote:
      'Instead of scrolling through dozens of messy group chats, our campus desk approves verified handovers with a complete AI audit trail.',
    author: 'Dr. Elena Vance',
    role: 'Campus Security Admin · DEMO TESTIMONIAL',
  },
];

const HOW_IT_WORKS = [
  {
    step: '01',
    icon: Upload,
    title: 'Report Lost or Found',
    desc: 'Submit item details, campus location, timestamp, and a photograph. Sensitive details stay private.',
  },
  {
    step: '02',
    icon: Cpu,
    title: '6 AI Agents Investigate',
    desc: 'Vision, NLP, Matching, Verification, and Notification agents collaborate autonomously through our central orchestrator.',
  },
  {
    step: '03',
    icon: Lock,
    title: 'Private Ownership Gate',
    desc: 'Claimants answer targeted private questions generated from hidden report details—never exposed publicly.',
  },
  {
    step: '04',
    icon: ShieldCheck,
    title: 'Supervised Recovery',
    desc: 'Campus administrators review verification scores and approve secure handover with a complete audit trail.',
  },
];

const REALTIME_EVENTS = ['stats_updated', 'recovery_updated', 'item_reported'] as const;

export function LandingPage() {
  const [showcase, setShowcase] = useState<PublicShowcaseData | null>(null);
  const [agents, setAgents] = useState<AgentCardState[]>([]);
  const { connected, liveFeed } = useRealtime();

  const loadData = useCallback(() => {
    apiRequest<PublicShowcaseData>('/items/public/recent')
      .then(setShowcase)
      .catch(() => {});
    apiRequest<{ agents: AgentCardState[] }>('/agents/status')
      .then((d) => setAgents(d.agents))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useRealtimeRefresh([...REALTIME_EVENTS], loadData);

  return (
    <div className="hero-glow">
      {/* HERO SECTION */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="mx-auto max-w-4xl text-center"
        >
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1 text-xs font-medium text-blue-300">
            <span
              className={`h-2 w-2 rounded-full ${connected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}
            />
            <Sparkles className="h-3.5 w-3.5 text-violet-400" />
            <span>Autonomous 6-Agent Campus Recovery · Real-Time Stream</span>
          </div>

          <h1 className="bg-gradient-to-b from-white via-white to-slate-300 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-6xl">
            Lost Something? Let AI Find It.
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            The Lost &amp; Found Detective deploys six collaborative AI agents—combining computer vision,
            weighted campus matching, and zero-leak ownership verification—to reunite students with lost
            belongings in minutes instead of weeks.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/report-lost"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-blue-600/25 transition hover:scale-[1.02] hover:opacity-95"
            >
              <Search className="h-4 w-4" />
              Report Lost Item
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              to="/report-found"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:border-blue-400/50 hover:bg-white/10"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Report Found Item
            </Link>

            <Link
              to="/demo"
              className="inline-flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-5 py-3.5 text-sm font-semibold text-violet-200 transition hover:bg-violet-500/20"
            >
              <Zap className="h-4 w-4 text-violet-400" />
              Run Live AI Demo
            </Link>
          </div>
        </motion.div>

        {/* ANIMATED STATISTICS */}
        <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <AnimatedStat
            label="Items Successfully Recovered"
            value={showcase?.stats.recovered_items ?? 1}
            accent="text-emerald-400"
          />
          <AnimatedStat
            label="AI-Verified Candidate Matches"
            value={showcase?.stats.successful_matches ?? 4}
            accent="text-blue-400"
          />
          <AnimatedStat
            label="Active Campus Reports Monitored"
            value={showcase?.stats.active_reports ?? 3}
            accent="text-violet-400"
          />
        </div>

        {liveFeed.length > 0 && (
          <div
            aria-live="polite"
            className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-blue-500/25 bg-blue-500/10 px-4 py-2.5 text-xs text-blue-200"
          >
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <strong className="text-white">Live Campus Pulse:</strong>{' '}
              {String(liveFeed[0].data?.output_summary || liveFeed[0].data?.item_name || liveFeed[0].type)}
            </span>
            <Link to="/command-center" className="shrink-0 font-semibold text-blue-300 hover:underline">
              Watch Agents →
            </Link>
          </div>
        )}
      </section>

      {/* AI AGENT NETWORK VISUALIZATION */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">Multi-Agent Core</p>
            <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">Autonomous Detective Network</h2>
          </div>
          <Link to="/command-center" className="text-xs font-semibold text-blue-400 hover:text-blue-300">
            Open Live AI Command Center →
          </Link>
        </div>
        <AgentCollaborationGraph agents={agents} />
      </section>

      {/* HOW IT WORKS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-violet-400">End-to-End Recovery</p>
          <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">How It Works</h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          {HOW_IT_WORKS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.step} className="glass-card rounded-2xl p-5 hover:border-blue-500/30 transition">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400 border border-blue-400/20">
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-500">{item.step}</span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* RECENTLY RECOVERED ITEMS */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">Proven Outcomes</p>
            <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">Recently Recovered Items</h2>
          </div>
          <Link to="/analytics" className="text-xs font-semibold text-blue-400 hover:text-blue-300">
            View Campus Analytics →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {(showcase?.recent_recovered || []).map((rec) => (
            <div key={rec.id} className="glass-card overflow-hidden rounded-2xl">
              {rec.image_path && (
                <div className="h-40 w-full overflow-hidden border-b border-white/10 bg-slate-950">
                  <img
                    src={rec.image_path}
                    alt={rec.item_name}
                    className="h-full w-full object-cover"
                  />
                </div>
              )}
              <div className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 border border-emerald-500/30">
                    Recovered
                  </span>
                  {Boolean(rec.is_demo) && (
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                      DEMO CASE
                    </span>
                  )}
                </div>
                <h3 className="mt-3 text-base font-semibold text-white">{rec.item_name}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-blue-400" />
                  {rec.handover_location}
                </p>
                <div className="mt-3">
                  <ConfidenceBadge level={rec.confidence_level} score={rec.overall_score} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* DEMO TESTIMONIALS */}
      <section className="mx-auto max-w-7xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-blue-400">
            Campus Stories (Sample Demo Content)
          </p>
          <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">Trusted Across Campus</h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {DEMO_TESTIMONIALS.map((t) => (
            <div key={t.author} className="glass-card rounded-2xl p-6">
              <Quote className="h-5 w-5 text-violet-400/80" />
              <p className="mt-3 text-sm leading-relaxed text-slate-300">“{t.quote}”</p>
              <div className="mt-5 border-t border-white/10 pt-3">
                <p className="text-xs font-semibold text-white">{t.author}</p>
                <p className="text-[11px] text-slate-400">{t.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
