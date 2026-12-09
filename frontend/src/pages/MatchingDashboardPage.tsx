import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Lock,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { PotentialMatch, VerificationQuestion } from '../types';
import { ConfidenceBadge } from '../components/ConfidenceBadge';
import { StatusBadge } from '../components/StatusBadge';
import { useRealtimeRefresh } from '../hooks/useRealtimeRefresh';
import { useRealtime } from '../contexts/RealtimeContext';
import { useAuth } from '../contexts/AuthContext';

interface HandoverMessage {
  id: number;
  match_id: number;
  sender_user_id: number;
  sender_name: string;
  sender_role: string;
  message: string;
  created_at: string;
}

const MATCH_EVENTS = ['match_updated', 'recovery_updated'] as const;

function ScoreBar({ label, score, weight }: { label: string; score: number; weight?: number }) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-slate-400">
          {label} {typeof weight === 'number' ? `(${Math.round(weight * 100)}%)` : ''}
        </span>
        <span className="font-mono font-semibold text-slate-200">{Math.round(score)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-blue-500 to-violet-500"
          style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
        />
      </div>
    </div>
  );
}

export function MatchingDashboardPage() {
  const { user } = useAuth();
  const { subscribe } = useRealtime();
  const [matches, setMatches] = useState<PotentialMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMatch, setSelectedMatch] = useState<PotentialMatch | null>(null);
  const [questions, setQuestions] = useState<VerificationQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{
    status: string;
    evaluation_score: number;
    evaluation_notes: string;
  } | null>(null);
  const [actionError, setActionError] = useState('');

  // Real-time handover chat state
  const [chatMatch, setChatMatch] = useState<PotentialMatch | null>(null);
  const [chatMessages, setChatMessages] = useState<HandoverMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatError, setChatError] = useState('');

  const loadMatches = useCallback(async () => {
    try {
      const data = await apiRequest<{ matches: PotentialMatch[] }>('/matches');
      setMatches(data.matches);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatches().catch(() => {});
  }, [loadMatches]);

  useRealtimeRefresh([...MATCH_EVENTS], loadMatches);

  useEffect(() => {
    if (!chatMatch) return;
    return subscribe(['handover_message'], (payload) => {
      const msg = payload.data as unknown as HandoverMessage;
      if (msg && msg.match_id === chatMatch.id) {
        setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    });
  }, [chatMatch, subscribe]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedMatch(null);
        setChatMatch(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const openChat = async (match: PotentialMatch) => {
    setChatMatch(match);
    setChatError('');
    setChatMessages([]);
    try {
      const data = await apiRequest<{ messages: HandoverMessage[] }>(`/matches/${match.id}/messages`);
      setChatMessages(data.messages);
    } catch (err) {
      setChatError((err as Error).message);
    }
  };

  const handleSendChat = async (e: FormEvent) => {
    e.preventDefault();
    if (!chatMatch || !chatDraft.trim()) return;
    setChatError('');
    try {
      const res = await apiRequest<{ message: HandoverMessage }>(`/matches/${chatMatch.id}/messages`, {
        method: 'POST',
        body: JSON.stringify({ message: chatDraft.trim() }),
      });
      setChatMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      setChatDraft('');
    } catch (err) {
      setChatError((err as Error).message);
    }
  };

  const openVerification = async (match: PotentialMatch) => {
    setSelectedMatch(match);
    setVerifyFeedback(null);
    setActionError('');
    setAnswers({});
    setVerifyLoading(true);
    try {
      let data = await apiRequest<{ questions: VerificationQuestion[] }>(`/verification/${match.id}`);
      if (data.questions.length === 0 && match.can_verify) {
        data = await apiRequest<{ questions: VerificationQuestion[] }>(`/verification/${match.id}/initiate`, {
          method: 'POST',
        });
      }
      setQuestions(data.questions);
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleSubmitAnswers = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedMatch) return;
    setVerifyLoading(true);
    setActionError('');
    try {
      const payload = {
        answers: questions.map((q) => ({
          question_id: q.id,
          answer: answers[q.id] || '',
        })),
      };
      const res = await apiRequest<{
        status: string;
        evaluation_score: number;
        evaluation_notes: string;
      }>(`/verification/${selectedMatch.id}/submit`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setVerifyFeedback(res);
      await loadMatches();
    } catch (err) {
      setActionError((err as Error).message);
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleReject = async (matchId: number) => {
    await apiRequest(`/matches/${matchId}/reject`, { method: 'POST' });
    await loadMatches();
  };

  const handleFlag = async (matchId: number) => {
    await apiRequest(`/matches/${matchId}/flag`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'User flagged mismatch or suspicious claim' }),
    });
    await loadMatches();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-500/15 px-3 py-1 text-xs font-medium text-violet-300 border border-violet-500/30">
            <Sparkles className="h-3.5 w-3.5" /> Multi-Factor Candidate Ranking
          </span>
          <h1 className="mt-2 text-3xl font-bold text-white">Intelligent Matching Dashboard</h1>
          <p className="mt-1 text-sm text-slate-400">
            Confidence scores rank candidates transparently. High similarity never grants automatic ownership without private verification and admin approval.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex py-16 justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-500 border-t-transparent" />
        </div>
      ) : matches.length === 0 ? (
        <div className="glass-card rounded-2xl p-10 text-center text-sm text-slate-400">
          No candidate matches available yet. Submit a lost or found report to trigger AI matching.
        </div>
      ) : (
        <div className="space-y-6">
          {matches.map((m) => (
            <div key={m.id} className="glass-card rounded-2xl p-6 space-y-5">
              {/* Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-xs text-slate-400">Match #{m.id}</span>
                  <ConfidenceBadge level={m.confidence_level} score={m.overall_score} />
                  <StatusBadge status={m.status} />
                  {m.is_demo && (
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400">
                      DEMO SCENARIO
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {m.can_verify && m.status !== 'recovered' && m.status !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => openVerification(m)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow hover:opacity-95"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      {m.verification_response?.status === 'passed'
                        ? 'Verification Passed (Awaiting Admin)'
                        : 'Initiate / Answer Verification'}
                    </button>
                  )}
                  {!m.can_verify && (
                    <button
                      type="button"
                      onClick={() => openVerification(m)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300 hover:bg-white/5"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-blue-400" /> View Details
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openChat(m)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs font-medium text-blue-300 hover:bg-blue-500/20"
                  >
                    <MessageSquare className="h-3.5 w-3.5" /> Live Chat
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReject(m.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFlag(m.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 hover:border-amber-500/40 hover:text-amber-300"
                  >
                    <Flag className="h-3.5 w-3.5" /> Flag
                  </button>
                </div>
              </div>

              {/* Side-by-side Comparison */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4 flex gap-4">
                  {m.lost_item.image_path && (
                    <img
                      src={m.lost_item.image_path}
                      alt={m.lost_item.item_name}
                      className="h-24 w-28 shrink-0 rounded-lg object-cover border border-white/10 bg-slate-950"
                    />
                  )}
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-300">
                      Lost Item Report #{m.lost_item.id}
                    </span>
                    <h3 className="mt-0.5 text-sm font-semibold text-white truncate">{m.lost_item.item_name}</h3>
                    <p className="mt-1 text-xs text-slate-300 line-clamp-2">{m.lost_item.description}</p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      Location: <span className="text-slate-200">{m.lost_item.last_known_location}</span>
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4 flex gap-4">
                  {m.found_item.image_path && (
                    <img
                      src={m.found_item.image_path}
                      alt={m.found_item.item_name}
                      className="h-24 w-28 shrink-0 rounded-lg object-cover border border-white/10 bg-slate-950"
                    />
                  )}
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                      Found Item Report #{m.found_item.id}
                    </span>
                    <h3 className="mt-0.5 text-sm font-semibold text-white truncate">{m.found_item.item_name}</h3>
                    <p className="mt-1 text-xs text-slate-300 line-clamp-2">{m.found_item.description}</p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      Location: <span className="text-slate-200">{m.found_item.found_location}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Transparent Weights & Factors */}
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                <div className="space-y-2.5 rounded-xl border border-white/10 bg-slate-950/50 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-blue-300">Weighted Score Breakdown</h4>
                  <ScoreBar label="Image Similarity" score={m.image_score} weight={m.weights_used?.image} />
                  <ScoreBar label="Description" score={m.description_score} weight={m.weights_used?.description} />
                  <ScoreBar label="Category" score={m.category_score} weight={m.weights_used?.category} />
                  <ScoreBar label="Location Proximity" score={m.location_score} weight={m.weights_used?.location} />
                  <ScoreBar label="Time Proximity" score={m.time_score} weight={m.weights_used?.time} />
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                    Matching Characteristics
                  </h4>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                    {m.matching_characteristics.map((c, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{c}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-white/10 bg-slate-950/50 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                    Differences &amp; AI Explanation
                  </h4>
                  <ul className="mt-2.5 space-y-1.5 text-xs text-slate-300">
                    {m.differences.map((d, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 border-t border-white/10 pt-2.5 text-[11px] leading-relaxed text-slate-400">
                    {m.explanation}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* OWNERSHIP VERIFICATION MODAL */}
      {selectedMatch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="verify-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="glass-card w-full max-w-xl rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 id="verify-modal-title" className="text-lg font-bold text-white">
                  Ownership Verification Challenge
                </h2>
                <p className="text-xs text-slate-400">
                  Match #{selectedMatch.id} · Expected answers are encrypted/hidden on backend.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close verification dialog"
                onClick={() => setSelectedMatch(null)}
                className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/5"
              >
                Close
              </button>
            </div>

            {actionError && (
              <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                {actionError}
              </div>
            )}

            {verifyFeedback && (
              <div
                className={`mt-4 rounded-xl border p-4 text-xs ${
                  verifyFeedback.status === 'passed'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                }`}
              >
                <p className="font-semibold">
                  Verification {verifyFeedback.status.toUpperCase()} ({verifyFeedback.evaluation_score}%)
                </p>
                <p className="mt-1">{verifyFeedback.evaluation_notes}</p>
                {verifyFeedback.status === 'passed' && (
                  <p className="mt-2 text-emerald-300">
                    Queued for Administrator Supervised Handover Approval!
                  </p>
                )}
              </div>
            )}

            {verifyLoading && questions.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">
                Ownership Verification Agent preparing challenge questions...
              </p>
            ) : !selectedMatch.can_verify ? (
              <p className="py-6 text-xs text-slate-300">
                Only the owner of the lost item report (or an administrator) can submit ownership verification answers for this match. Sign in as the matching Demo Student in Demo Mode to test this challenge!
              </p>
            ) : (
              <form onSubmit={handleSubmitAnswers} className="mt-4 space-y-4">
                {questions.map((q, idx) => (
                  <div key={q.id}>
                    <label className="block text-xs font-medium text-slate-200">
                      Q{idx + 1}. {q.question_text}
                    </label>
                    <input
                      type="text"
                      required
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                      placeholder="Enter your private verification answer..."
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-slate-900/90 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                    />
                  </div>
                ))}

                <button
                  type="submit"
                  disabled={verifyLoading}
                  className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {verifyLoading ? 'Evaluating Answers...' : 'Submit Verification Answers'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
      {/* REAL-TIME HANDOVER CHAT MODAL */}
      {chatMatch && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="chat-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="glass-card flex w-full max-w-lg flex-col rounded-2xl p-6 shadow-2xl max-h-[85vh]">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 id="chat-modal-title" className="text-base font-bold text-white">
                  Real-Time Handover Coordination (Match #{chatMatch.id})
                </h2>
                <p className="text-xs text-slate-400">
                  Private channel for claimant, finder, and campus administrator. Contact details remain hidden.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close handover chat"
                onClick={() => setChatMatch(null)}
                className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/5"
              >
                Close
              </button>
            </div>

            {chatError && (
              <div role="alert" className="mt-3 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                {chatError}
              </div>
            )}

            <div aria-live="polite" className="my-4 flex-1 space-y-2.5 overflow-y-auto pr-1 min-h-[180px]">
              {chatMessages.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-400">
                  No handover messages yet. Coordinate pickup at Campus Security Desk.
                </p>
              ) : (
                chatMessages.map((msg) => {
                  const isMine = user?.id === msg.sender_user_id;
                  return (
                    <div
                      key={msg.id}
                      className={`rounded-xl border p-3 text-xs ${
                        isMine
                          ? 'ml-8 border-blue-500/30 bg-blue-500/15 text-white'
                          : 'mr-8 border-white/10 bg-slate-900/80 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
                        <span className="font-semibold text-blue-300">
                          {msg.sender_name} ({msg.sender_role})
                        </span>
                        <span>{new Date(msg.created_at).toLocaleTimeString()}</span>
                      </div>
                      <p className="mt-1 leading-relaxed">{msg.message}</p>
                    </div>
                  );
                })
              )}
            </div>

            {!chatError && (
              <form onSubmit={handleSendChat} className="flex items-center gap-2 border-t border-white/10 pt-3">
                <label htmlFor="handover-chat-input" className="sr-only">
                  Handover message
                </label>
                <input
                  id="handover-chat-input"
                  type="text"
                  value={chatDraft}
                  onChange={(e) => setChatDraft(e.target.value)}
                  placeholder="Write a real-time message..."
                  className="flex-1 rounded-xl border border-white/10 bg-slate-900/90 px-3 py-2 text-xs text-white outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
                >
                  <Send className="h-3.5 w-3.5" /> Send
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
