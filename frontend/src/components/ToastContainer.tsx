import { AnimatePresence, motion } from 'framer-motion';
import { BellRing, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useNotifications } from '../contexts/NotificationContext';

export function ToastContainer() {
  const { toasts, dismissToast, markAsRead } = useNotifications();

  return (
    <div
      aria-live="polite"
      aria-label="Live notifications"
      className="fixed bottom-4 right-4 z-50 flex w-80 sm:w-96 flex-col gap-2.5 pointer-events-none"
    >
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="pointer-events-auto rounded-xl border border-blue-400/40 bg-[#0B1120]/95 p-3.5 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-500/20 text-blue-300">
                  <BellRing className="h-3.5 w-3.5" />
                </div>
                <p className="text-xs font-semibold text-white">{toast.title}</p>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{toast.message}</p>
            {toast.related_match_id && (
              <Link
                to="/matches"
                onClick={() => {
                  markAsRead(toast.id);
                  dismissToast(toast.id);
                }}
                className="mt-2 inline-block text-[11px] font-semibold text-blue-400 hover:underline"
              >
                Open Match &amp; Verification →
              </Link>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
