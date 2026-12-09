import { ChangeEvent, FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Sparkles, CheckCircle2, ArrowRight, AlertCircle, Camera } from 'lucide-react';
import { apiRequest } from '../services/api';
import { AgentExecutionEvent, ITEM_CATEGORIES, ImageAnalysisSummary } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { CameraCaptureModal } from '../components/CameraCaptureModal';

export function ReportLostPage() {
  const [form, setForm] = useState({
    item_name: '',
    category: ITEM_CATEGORIES[0],
    description: '',
    lost_datetime: new Date().toISOString().slice(0, 16),
    last_known_location: '',
    distinctive_features: '',
    private_verification_notes: '',
    reward_info: '',
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    image_analysis: ImageAnalysisSummary;
    matches: Array<{ id: number; overall_score: number; confidence_level: string; found_item_name: string }>;
    executions: AgentExecutionEvent[];
  } | null>(null);

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setImageFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append('image', imageFile);

      const data = await apiRequest<{
        workflow: {
          image_analysis: ImageAnalysisSummary;
          matches: Array<{ id: number; overall_score: number; confidence_level: string; found_item_name: string }>;
          executions: AgentExecutionEvent[];
        };
      }>('/items/lost', {
        method: 'POST',
        body: fd,
      });

      setResult(data.workflow);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/15 px-3 py-1 text-xs font-medium text-blue-300 border border-blue-400/25">
          <Sparkles className="h-3.5 w-3.5" /> Autonomous Investigation Trigger
        </span>
        <h1 className="mt-2 text-3xl font-bold text-white">Report Lost Item</h1>
        <p className="mt-1 text-sm text-slate-400">
          Upon submission, our 6 AI agents analyze your photograph, build a profile, and search campus found records automatically.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {result ? (
        <div className="glass-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-emerald-400" />
            <div>
              <h2 className="text-lg font-bold text-white">Report Submitted &amp; AI Investigation Completed</h2>
              <p className="text-xs text-slate-400">
                Analysis Mode:{' '}
                <span className="font-mono text-blue-300">{result.image_analysis.analysis_mode}</span>
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-blue-300">
              Agent 1 — Image Intelligence Extraction
            </h3>
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              <div>
                <span className="text-slate-400">Object:</span>{' '}
                <span className="text-white">{result.image_analysis.object_type}</span>
              </div>
              <div>
                <span className="text-slate-400">Color:</span>{' '}
                <span className="text-white">{result.image_analysis.main_color}</span>
              </div>
              <div>
                <span className="text-slate-400">Brand:</span>{' '}
                <span className="text-white">{result.image_analysis.brand}</span>
              </div>
            </div>
            <p className="mt-2 text-xs text-slate-400">{result.image_analysis.observations}</p>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
              Multi-Agent Execution Timeline
            </h3>
            <div className="space-y-2">
              {result.executions.map((ex) => (
                <div
                  key={ex.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/50 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">{ex.agent_name}</span>
                    <p className="text-slate-400">{ex.output_summary}</p>
                  </div>
                  <StatusBadge status={ex.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/matches"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
            >
              View Candidate Matches ({result.matches.length})
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/command-center"
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
            >
              Open AI Command Center
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Item Name *</label>
              <input
                type="text"
                required
                value={form.item_name}
                onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                placeholder="e.g., Apple AirPods Pro Case"
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as typeof form.category })}
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Lost Date &amp; Approximate Time *</label>
              <input
                type="datetime-local"
                required
                value={form.lost_datetime}
                onChange={(e) => setForm({ ...form, lost_datetime: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Last Known Location *</label>
              <input
                type="text"
                required
                value={form.last_known_location}
                onChange={(e) => setForm({ ...form, last_known_location: e.target.value })}
                placeholder="e.g., Central Library 3rd Floor Study Area"
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Detailed Description *</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe color, brand, size, condition, or accessories..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Distinctive Features</label>
              <input
                type="text"
                value={form.distinctive_features}
                onChange={(e) => setForm({ ...form, distinctive_features: e.target.value })}
                placeholder="e.g., Blue triangle sticker inside lid, scratch on corner"
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Optional Reward Information</label>
              <input
                type="text"
                value={form.reward_info}
                onChange={(e) => setForm({ ...form, reward_info: e.target.value })}
                placeholder="e.g., Coffee voucher or $15 thank-you"
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Private Verification Notes <span className="text-slate-500">(Stored privately for ownership proof)</span>
            </label>
            <input
              type="text"
              value={form.private_verification_notes}
              onChange={(e) => setForm({ ...form, private_verification_notes: e.target.value })}
              placeholder="Secret detail only you know (e.g., lockscreen photo, engraving, contents)"
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="block text-xs font-medium text-slate-300">Item Photograph (Max 5 MB)</span>
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
              >
                <Camera className="h-3.5 w-3.5" /> Use Live Camera
              </button>
            </div>
            <label className="mt-1 flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-white/20 bg-slate-900/50 p-4 hover:border-blue-400/50">
              <div className="flex items-center gap-3">
                <Upload className="h-5 w-5 text-blue-400" />
                <div>
                  <p className="text-xs font-medium text-white">
                    {imageFile ? imageFile.name : 'Click to upload JPG, PNG, WEBP, or SVG'}
                  </p>
                  <p className="text-[11px] text-slate-400">Analyzed by Image Intelligence Agent</p>
                </div>
              </div>
              {preview && <img src={preview} alt="Preview" className="h-12 w-12 rounded-lg object-cover border border-white/10" />}
              <input type="file" accept="image/*" onChange={onFileChange} className="hidden" />
            </label>
          </div>

          {cameraOpen && (
            <CameraCaptureModal
              onCapture={(file, url) => {
                setImageFile(file);
                setPreview(url);
              }}
              onClose={() => setCameraOpen(false)}
            />
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 hover:opacity-95 disabled:opacity-50"
          >
            {submitting ? 'AI Agents Analyzing & Matching...' : 'Submit Lost Report & Start AI Investigation'}
          </button>
        </form>
      )}
    </div>
  );
}
