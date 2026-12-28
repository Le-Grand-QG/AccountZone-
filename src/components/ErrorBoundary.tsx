import React, { Component } from 'react';
import { AlertTriangle, Check, Copy, Home } from 'lucide-react';
import { AccountZoneLogo } from './Logo';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onGoHome?: () => void;
  resetKey?: string | number;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  copied: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      copied: false,
    };
  }

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
    const message =
      error instanceof Error && error.message
        ? error.message
        : typeof error === 'string' && error.trim()
          ? error
          : 'Erreur JavaScript inconnue';
    return {
      hasError: true,
      errorMessage: message,
      copied: false,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    // Log silently for diagnostics without disturbing the user session
    console.error('[AccountZone ErrorBoundary]', error, info.componentStack);
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps): void {
    if (
      this.state.hasError &&
      this.props.resetKey !== undefined &&
      prevProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ hasError: false, errorMessage: '', copied: false });
    }
  }

  private handleCopyError = async () => {
    const text = this.state.errorMessage || 'Erreur inconnue';
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      this.setState({ copied: true });
      window.setTimeout(() => {
        this.setState({ copied: false });
      }, 2000);
    } catch {
      // Ignore clipboard blocking in sandboxed iframe/preview
    }
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '', copied: false });
    try {
      this.props.onGoHome?.();
    } catch {
      // Keep recovery resilient even if callback throws
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[60vh] w-full flex items-center justify-center p-4 bg-[#0B1320] text-white">
        <div
          role="alert"
          className="w-full max-w-md rounded-2xl bg-[#131F33] border border-[#243656] shadow-2xl p-6 space-y-5"
        >
          <div className="flex flex-col items-center text-center gap-3">
            <div className="rounded-full shadow-[0_0_24px_rgba(242,201,76,0.16)]">
              <AccountZoneLogo size={54} showText={false} />
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/35 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-[#EF4444]" />
            </div>
            <h2 className="text-lg font-extrabold text-white leading-snug">
              Une erreur inattendue est survenue
            </h2>
            <p className="text-xs sm:text-sm text-[#94A3B8] leading-relaxed">
              Votre session et vos données cloud restent intactes. Vous pouvez revenir directement au Tableau de bord sans vous reconnecter.
            </p>
          </div>

          <div className="rounded-xl bg-[#0B1320] border border-[#243656] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-[#94A3B8]">
                Détail technique
              </span>
              <button
                type="button"
                onClick={this.handleCopyError}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#131F33] border border-[#243656] text-[11px] font-semibold text-[#F2C94C] hover:border-[#F2C94C]/50 transition-colors"
              >
                {this.state.copied ? (
                  <>
                    <Check className="w-3 h-3 text-[#22C55E]" />
                    Copié
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    Copier
                  </>
                )}
              </button>
            </div>
            <pre className="text-[11px] font-mono text-[#FCA5A5] whitespace-pre-wrap break-words max-h-28 overflow-y-auto select-all">
              {this.state.errorMessage}
            </pre>
          </div>

          <button
            type="button"
            onClick={this.handleGoHome}
            className="w-full h-11 rounded-xl az-gold-gradient text-sm font-bold text-[#0B1320] flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all"
          >
            <Home className="w-4 h-4" />
            Revenir au Tableau de bord
          </button>
        </div>
      </div>
    );
  }
}
