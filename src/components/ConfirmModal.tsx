import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title = 'Confirmer la suppression',
  message,
  confirmLabel = 'Oui, supprimer',
  cancelLabel = 'Annuler',
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-az-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-[#131F33] border border-[#243656] shadow-2xl p-6 space-y-5 animate-az-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/35 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-[#EF4444]" />
          </div>
          <h3 id="confirm-modal-title" className="text-lg font-bold text-white">
            {title}
          </h3>
          <p className="text-sm text-[#94A3B8] leading-relaxed">{message}</p>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 h-11 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white hover:border-[#334C78] transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex-1 h-11 rounded-xl bg-[#EF4444] text-sm font-bold text-white hover:bg-[#DC2626] active:scale-[0.98] transition-all"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
