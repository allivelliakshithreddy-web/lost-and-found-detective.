import { ChangeEvent, FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Shield, CheckCircle2, ArrowRight, AlertCircle, Camera } from 'lucide-react';
import { apiRequest } from '../services/api';
import { AgentExecutionEvent, ITEM_CATEGORIES, ImageAnalysisSummary } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { CameraCaptureModal } from '../components/CameraCaptureModal';

export function ReportFoundPage() {
  const [form, setForm] = useState({
    item_name: '',
    category: ITEM_CATEGORIES[0],
    description: '',
    found_datetime: new Date().toISOString().slice(0, 16),
    found_location: '',
    distinctive_characteristics: '',
    private_identifying_details: '',
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    image_analysis: ImageAnalysisSummary;
    matches: Array<{ id: number; overall_score: number; confidence_level: string }>;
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
          matches: Array<{ id: number; overall_score: number; confidence_level: string }>;
          executions: AgentExecutionEvent[];
        };
      }>('/items/found', {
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
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-medium text-emerald-300 border border-emerald-400/25">
          <Shield className="h-3.5 w-3.5" /> Privacy-Safeguarded Found Report
        </span>
        <h1 className="mt-2 text-3xl font-bold text-white">Report Found Item</h1>
        <p className="mt-1 text-sm text-slate-400">
          Do not expose sensitive ID numbers publicly—private identifying details are locked for our Ownership Verification Agent.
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
              <h2 className="text-lg font-bold text-white">Found Item Registered &amp; Matched by AI</h2>
              <p className="text-xs text-slate-400">
                Analysis Mode: <span className="font-mono text-blue-300">{result.image_analysis.analysis_mode}</span>
              </p>
            </div>
          </div>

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

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/matches"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white"
            >
              Inspect Matches ({result.matches.length})
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/command-center"
              className="rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/5"
            >
              AI Command Center
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="glass-card rounded-2xl p-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Item Title *</label>
              <input
                type="text"
                required
                value={form.item_name}
                onChange={(e) => setForm({ ...form, item_name: e.target.value })}
                placeholder="e.g., White Wireless Earbuds Case"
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
              <label className="block text-xs font-medium text-slate-300">Found Date &amp; Time *</label>
              <input
                type="datetime-local"
                required
                value={form.found_datetime}
                onChange={(e) => setForm({ ...form, found_datetime: e.target.value })}
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Found Location *</label>
              <input
                type="text"
                required
                value={form.found_location}
                onChange={(e) => setForm({ ...form, found_location: e.target.value })}
                placeholder="e.g., Central Library Desk 14"
                className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">General Description *</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe general appearance without revealing secret contents or ID numbers..."
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Distinctive Characteristics (Protected)</label>
            <input
              type="text"
              value={form.distinctive_characteristics}
              onChange={(e) => setForm({ ...form, distinctive_characteristics: e.target.value })}
              placeholder="e.g., Silicone sleeve, small sticker"
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Private Identifying Details <span className="text-emerald-400">(Hidden from public; used ONLY for verification)</span>
            </label>
            <input
              type="text"
              value={form.private_identifying_details}
              onChange={(e) => setForm({ ...form, private_identifying_details: e.target.value })}
              placeholder="e.g., Engraved initials LP, contents inside pocket, last 4 digits"
              className="mt-1 w-full rounded-xl border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="block text-xs font-medium text-slate-300">Item Photograph (Max 5 MB)</span>
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
              >
                <Camera className="h-3.5 w-3.5" /> Use Live Camera
              </button>
            </div>
            <label className="mt-1 flex cursor-pointer items-center justify-between rounded-xl border border-dashed border-white/20 bg-slate-900/50 p-4 hover:border-emerald-400/50">
              <div className="flex items-center gap-3">
                <Upload className="h-5 w-5 text-emerald-400" />
                <div>
                  <p className="text-xs font-medium text-white">
                    {imageFile ? imageFile.name : 'Click to upload found item photo'}
                  </p>
                  <p className="text-[11px] text-slate-400">Stored securely &amp; analyzed by Image Intelligence Agent</p>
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
            className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-blue-600 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-600/20 hover:opacity-95 disabled:opacity-50"
          >
            {submitting ? 'AI Agents Analyzing & Matching...' : 'Submit Found Report'}
          </button>
        </form>
      )}
    </div>
  );
}
