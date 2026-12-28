import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'success' | 'error' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  if (!toast) return null;

  const tone = toast.tone ?? 'success';
  const styles =
    tone === 'error'
      ? 'border-[#EF4444]/40 bg-[#1B1218] text-white'
      : tone === 'info'
        ? 'border-[#F2C94C]/40 bg-[#131F33] text-white'
        : 'border-[#22C55E]/40 bg-[#0F221A] text-white';

  const Icon = tone === 'error' ? AlertCircle : tone === 'info' ? Info : CheckCircle2;
  const iconColor =
    tone === 'error' ? 'text-[#EF4444]' : tone === 'info' ? 'text-[#F2C94C]' : 'text-[#22C55E]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-16 inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:min-w-[260px] sm:max-w-md z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-md animate-az-slide-up ${styles}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
        <span className="text-sm font-medium truncate">{toast.text}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Fermer la notification"
        className="p-1 rounded-lg text-[#94A3B8] hover:text-white transition-colors shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
