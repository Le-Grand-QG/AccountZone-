import React, { useEffect, useId, useState } from 'react';
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react';

export type ConfirmModalVariant = 'danger' | 'warning' | 'gold' | 'info';

type ConfirmErrorHandler = (message: string) => void;

let globalConfirmErrorHandler: ConfirmErrorHandler | null = null;

export function setConfirmModalErrorHandler(handler: ConfirmErrorHandler | null): void {
  globalConfirmErrorHandler = handler;
}

function toSafeText(value: unknown, fallback: string): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return fallback;
}

function toSafeReactNode(value: unknown): React.ReactNode {
  if (value === null || value === undefined || typeof value === 'boolean') return null;
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (React.isValidElement(value)) return value;
  if (Array.isArray(value)) {
    return value.map((item, idx) => (
      <React.Fragment key={idx}>{toSafeReactNode(item)}</React.Fragment>
    ));
  }
  if (value instanceof Error) return value.message || 'Erreur inattendue';
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  message: React.ReactNode;
  details?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmModalVariant;
  doubleConfirmLabel?: string;
  checkboxLabel?: string;
  confirmDisabled?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  onError?: (message: string) => void;
}

const VARIANT_STYLES: Record<
  ConfirmModalVariant,
  {
    border: string;
    iconBg: string;
    iconBorder: string;
    iconColor: string;
    button: string;
    checkboxAccent: string;
    checkboxBox: string;
  }
> = {
  danger: {
    border: 'border-[#EF4444]/35',
    iconBg: 'bg-[#EF4444]/15',
    iconBorder: 'border-[#EF4444]/35',
    iconColor: 'text-[#EF4444]',
    button: 'bg-[#EF4444] text-white hover:bg-[#DC2626]',
    checkboxAccent: 'accent-[#EF4444]',
    checkboxBox: 'bg-[#EF4444]/8 border-[#EF4444]/30',
  },
  warning: {
    border: 'border-[#EAB308]/35',
    iconBg: 'bg-[#EAB308]/15',
    iconBorder: 'border-[#EAB308]/35',
    iconColor: 'text-[#EAB308]',
    button: 'bg-[#EAB308] text-[#0B1320] hover:brightness-105',
    checkboxAccent: 'accent-[#EAB308]',
    checkboxBox: 'bg-[#EAB308]/8 border-[#EAB308]/30',
  },
  gold: {
    border: 'border-[#F2C94C]/40',
    iconBg: 'bg-[#F2C94C]/15',
    iconBorder: 'border-[#F2C94C]/35',
    iconColor: 'text-[#F2C94C]',
    button: 'az-gold-gradient text-[#0B1320] hover:opacity-95',
    checkboxAccent: 'accent-[#F2C94C]',
    checkboxBox: 'bg-[#F2C94C]/8 border-[#F2C94C]/30',
  },
  info: {
    border: 'border-[#3B82F6]/35',
    iconBg: 'bg-[#3B82F6]/15',
    iconBorder: 'border-[#3B82F6]/35',
    iconColor: 'text-[#60A5FA]',
    button: 'bg-[#3B82F6] text-white hover:bg-[#2563EB]',
    checkboxAccent: 'accent-[#3B82F6]',
    checkboxBox: 'bg-[#3B82F6]/8 border-[#3B82F6]/30',
  },
};

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title = 'Confirmer la suppression',
  message,
  details,
  confirmLabel = 'Oui, supprimer',
  cancelLabel = 'Annuler',
  variant = 'danger',
  doubleConfirmLabel,
  checkboxLabel,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  onError,
}) => {
  const [checked, setChecked] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const checkboxId = useId();

  const resolvedCheckboxText = toSafeText(doubleConfirmLabel ?? checkboxLabel, '').trim();
  const safeTitle = toSafeText(title, 'Confirmation');
  const safeConfirmLabel = toSafeText(confirmLabel, 'Confirmer');
  const safeCancelLabel = toSafeText(cancelLabel, 'Annuler');
  const safeMessage = toSafeReactNode(message);
  const safeDetails = toSafeReactNode(details);

  useEffect(() => {
    setChecked(false);
    setLocalError(null);
    setBusy(false);
  }, [isOpen, resolvedCheckboxText, safeTitle]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        setChecked(false);
        setLocalError(null);
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, busy, onCancel]);

  if (!isOpen) return null;

  const styles = VARIANT_STYLES[variant] ?? VARIANT_STYLES.danger;
  const needsCheck = Boolean(resolvedCheckboxText);
  const isActionDisabled = busy || confirmDisabled || (needsCheck && !checked);
  const Icon =
    variant === 'danger' ? AlertTriangle : variant === 'info' ? Info : ShieldAlert;

  const handleClose = () => {
    if (busy) return;
    setChecked(false);
    setLocalError(null);
    onCancel();
  };

  const handleConfirmClick = () => {
    if (isActionDisabled) return;
    setLocalError(null);
    try {
      const result = onConfirm();
      if (result && typeof (result as Promise<void>).then === 'function') {
        setBusy(true);
        (result as Promise<void>)
          .catch((err: unknown) => {
            const msg =
              err instanceof Error && err.message
                ? err.message
                : 'Impossible d’exécuter cette action.';
            setLocalError(msg);
            if (onError) onError(msg);
            else globalConfirmErrorHandler?.(msg);
          })
          .finally(() => {
            setBusy(false);
          });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Impossible d’exécuter cette action.';
      setLocalError(msg);
      if (onError) onError(msg);
      else globalConfirmErrorHandler?.(msg);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-az-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={handleClose}
    >
      <div
        className={`w-full max-w-md rounded-2xl bg-[#131F33] border ${styles.border} shadow-2xl p-5 sm:p-6 space-y-4 animate-az-slide-up max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center text-center gap-3">
          <div
            className={`w-12 h-12 rounded-2xl ${styles.iconBg} border ${styles.iconBorder} flex items-center justify-center shrink-0`}
          >
            <Icon className={`w-6 h-6 ${styles.iconColor}`} />
          </div>
          <h3 id={titleId} className="text-lg font-bold text-white leading-snug">
            {safeTitle}
          </h3>
          <div className="text-sm text-[#94A3B8] leading-relaxed">{safeMessage}</div>
        </div>

        {safeDetails && (
          <div className="p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-xs text-[#E2E8F0]">
            {safeDetails}
          </div>
        )}

        {localError && (
          <p className="text-xs text-[#FCA5A5] bg-[#EF4444]/12 border border-[#EF4444]/35 rounded-xl px-3 py-2">
            {localError}
          </p>
        )}

        {needsCheck && (
          <label
            htmlFor={checkboxId}
            className={`flex items-start gap-3 p-3 rounded-xl border ${styles.checkboxBox} cursor-pointer select-none`}
          >
            <input
              id={checkboxId}
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
              className={`w-4 h-4 mt-0.5 shrink-0 ${styles.checkboxAccent}`}
            />
            <span className="text-xs font-medium text-white leading-relaxed">
              {resolvedCheckboxText}
            </span>
          </label>
        )}

        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={handleClose}
            className="sm:flex-1 h-11 px-4 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white hover:border-[#334C78] transition-colors disabled:opacity-50"
          >
            {safeCancelLabel}
          </button>
          <button
            type="button"
            disabled={isActionDisabled}
            onClick={handleConfirmClick}
            className={`sm:flex-[1.35] h-11 px-4 rounded-xl text-sm font-bold transition-all ${styles.button} disabled:opacity-35 disabled:cursor-not-allowed disabled:grayscale active:scale-[0.99]`}
          >
            {busy ? 'Traitement...' : safeConfirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
