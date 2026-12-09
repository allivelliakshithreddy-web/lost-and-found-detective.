import { Link } from 'react-router-dom';
import { Shield } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-white/10 bg-[#030612] py-10 text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-violet-600">
            <Shield className="h-4 w-4 text-white" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">The Lost &amp; Found Detective</p>
            <p className="text-xs text-slate-500">
              Autonomous Multi-Agent Campus Item Recovery · Privacy-First Verification
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          <Link to="/command-center" className="hover:text-white transition">
            AI Command Center
          </Link>
          <Link to="/matches" className="hover:text-white transition">
            Matching Engine
          </Link>
          <Link to="/analytics" className="hover:text-white transition">
            Analytics
          </Link>
          <Link to="/demo" className="hover:text-white transition">
            Live AI Demo
          </Link>
        </div>
      </div>
    </footer>
  );
}
