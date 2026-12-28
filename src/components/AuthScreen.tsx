import React, { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';
import { AccountZoneLogo } from './Logo';
import { mapSupabaseAuthError, supabase } from '../lib/supabase';

export const AuthScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Veuillez saisir une adresse e-mail valide.');
      return;
    }
    if (!password) {
      setErrorMsg('Veuillez saisir votre mot de passe.');
      return;
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setErrorMsg('Aucune connexion internet. Vérifiez votre réseau et réessayez.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) {
        setErrorMsg(mapSupabaseAuthError(error));
      }
    } catch (err) {
      setErrorMsg(mapSupabaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#0B1320] text-white flex flex-col items-center justify-center px-5 py-10 overflow-hidden">
      {/* Subtle golden halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[520px] h-[520px] rounded-full bg-[#F2C94C]/[0.09] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-1/4 w-[320px] h-[320px] rounded-full bg-[#243656]/40 blur-[100px]"
      />

      <div className="relative w-full max-w-[410px] rounded-3xl bg-[#131F33]/92 backdrop-blur-md border border-[#F2C94C]/25 shadow-[0_24px_70px_rgba(0,0,0,0.55)] p-7 sm:p-8">
        {/* Top brand section */}
        <div className="flex flex-col items-center text-center">
          <div className="rounded-full shadow-[0_0_30px_rgba(242,201,76,0.22)]">
            <AccountZoneLogo size={88} showText={false} />
          </div>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-white">
            Account<span className="text-[#F2C94C]">Zone</span> Manager
          </h1>
          <p className="mt-1.5 text-sm font-medium text-[#94A3B8]">
            Espace administrateur sécurisé
          </p>
        </div>

        {/* Error banner */}
        {errorMsg && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 p-3.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs sm:text-sm text-[#FCA5A5]"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-[#EF4444] mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Login form (strictly private, no registration) */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[#94A3B8] mb-1.5"
            >
              Adresse e-mail
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#94A3B8] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="admin@accountzone.com"
                disabled={submitting}
                className="w-full h-12 pl-10 pr-4 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C] transition-colors disabled:opacity-60"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-semibold text-[#94A3B8] mb-1.5"
            >
              Mot de passe
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#94A3B8] pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="••••••••"
                disabled={submitting}
                className="w-full h-12 pl-10 pr-12 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C] transition-colors disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                tabIndex={0}
                className="w-10 h-10 absolute right-1 top-1/2 -translate-y-1/2 rounded-lg flex items-center justify-center text-[#94A3B8] hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 mt-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F6D876] text-[#0B1320] text-sm font-extrabold tracking-wide flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-70 disabled:cursor-not-allowed shadow-[0_6px_20px_rgba(242,201,76,0.25)]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Connexion...
              </>
            ) : (
              'Se connecter'
            )}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#243656]/80 flex items-center justify-center gap-2 text-[11px] text-[#94A3B8]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#F2C94C]" />
          <span>Accès réservé · Synchronisation cloud chiffrée</span>
        </div>
      </div>
    </div>
  );
};
