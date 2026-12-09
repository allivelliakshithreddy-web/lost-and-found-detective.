import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, Mail, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/command-center');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const quickDemo = async (demoEmail: string) => {
    setError('');
    setLoading(true);
    try {
      const user = await demoLogin(demoEmail);
      navigate(user.role === 'admin' ? '/admin' : '/matches');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="glass-card rounded-2xl p-7 shadow-2xl">
        <h1 className="text-2xl font-bold text-white">Sign In</h1>
        <p className="mt-1 text-xs text-slate-400">
          Access your campus reports, ownership verification, and live AI matches.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300">Campus Email</label>
            <div className="relative mt-1">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="w-full rounded-xl border border-white/10 bg-slate-900/80 py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Password</label>
            <div className="relative mt-1">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-white/10 bg-slate-900/80 py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 hover:opacity-95 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-6 border-t border-white/10 pt-5">
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-blue-300">
            <Sparkles className="h-3.5 w-3.5" />
            Hackathon Judge Quick Demo Access
          </p>
          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => quickDemo('maya.lin@campus.edu')}
              className="rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-blue-400/40"
            >
              Demo Student: <span className="font-semibold text-white">Maya Lin</span> (Lost Student ID)
            </button>
            <button
              type="button"
              onClick={() => quickDemo('liam.patel@campus.edu')}
              className="rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-left text-xs text-slate-200 hover:border-blue-400/40"
            >
              Demo Student: <span className="font-semibold text-white">Liam Patel</span> (Lost AirPods Pro)
            </button>
            <button
              type="button"
              onClick={() => quickDemo('admin@campusdetective.edu')}
              className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-left text-xs text-violet-200 hover:bg-violet-500/20"
            >
              Demo Administrator: <span className="font-semibold text-white">Dr. Elena Vance</span>
            </button>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-slate-400">
          New to campus?{' '}
          <Link to="/register" className="font-semibold text-blue-400 hover:underline">
            Create Student Account
          </Link>
        </p>
      </div>
    </div>
  );
}
