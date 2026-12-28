import React from 'react';
import { CheckCircle2, AlertCircle, Info, X, Send } from 'lucide-react';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone?: 'success' | 'error' | 'info';
  action?: ToastAction;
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
      className={`fixed top-16 inset-x-4 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:min-w-[280px] sm:max-w-lg z-[80] flex flex-col gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl backdrop-blur-md animate-az-slide-up ${styles}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
          <span className="text-sm font-medium leading-snug">{toast.text}</span>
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
      {toast.action && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              const fn = toast.action?.onClick;
              onDismiss();
              fn?.();
            }}
            className="w-full sm:w-auto h-9 px-3.5 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] hover:opacity-95 active:scale-[0.99] transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            {toast.action.label}
          </button>
        </div>
      )}
    </div>
  );
};
