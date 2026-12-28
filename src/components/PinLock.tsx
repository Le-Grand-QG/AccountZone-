import React, { useState, useEffect, useCallback } from 'react';
import { Delete, ShieldCheck } from 'lucide-react';
import { AccountZoneLogo } from './Logo';

interface PinLockProps {
  expectedPin: string;
  onUnlock: () => void;
}

export const PinLock: React.FC<PinLockProps> = ({ expectedPin, onUnlock }) => {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = useCallback(
    (d: string) => {
      if (entered.length >= 4) return;
      const next = entered + d;
      setEntered(next);
      setError(false);

      if (next.length === 4) {
        if (next === expectedPin) {
          setTimeout(() => onUnlock(), 120);
        } else {
          setError(true);
          setTimeout(() => {
            setEntered('');
            setError(false);
          }, 550);
        }
      }
    },
    [entered, expectedPin, onUnlock]
  );

  const handleDelete = useCallback(() => {
    setEntered((prev) => prev.slice(0, -1));
    setError(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) handleDigit(e.key);
      if (e.key === 'Backspace') handleDelete();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDigit, handleDelete]);

  return (
    <div className="min-h-screen bg-[#0B1320] flex flex-col items-center justify-center px-6 py-10 text-white">
      <div className="w-full max-w-xs flex flex-col items-center">
        <div className="rounded-full shadow-[0_0_28px_rgba(242,201,76,0.18)]">
          <AccountZoneLogo size={92} showText={false} />
        </div>
        <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-center">
          Account<span className="text-[#F2C94C]">Zone</span> Manager
        </h1>
        <p className="mt-1.5 text-sm text-[#94A3B8] text-center">
          Entrez votre code PIN à 4 chiffres pour déverrouiller vos données locales.
        </p>

        <div
          className={`mt-8 flex items-center gap-4 ${error ? 'animate-az-shake' : ''}`}
          aria-label={`${entered.length} chiffres saisis sur 4`}
        >
          {[0, 1, 2, 3].map((i) => {
            const filled = i < entered.length;
            return (
              <div
                key={i}
                className={`w-4 h-4 rounded-full border-2 transition-all duration-150 ${
                  error
                    ? 'border-[#EF4444] bg-[#EF4444]'
                    : filled
                      ? 'border-[#F2C94C] bg-[#F2C94C] scale-110'
                      : 'border-[#243656] bg-transparent'
                }`}
              />
            );
          })}
        </div>

        <p className="h-6 mt-3 text-xs font-medium text-[#EF4444]">
          {error ? 'Code PIN incorrect. Réessayez.' : ''}
        </p>

        <div className="mt-4 grid grid-cols-3 gap-3.5 w-full">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-16 rounded-2xl bg-[#131F33] border border-[#243656] text-xl font-bold font-mono text-white hover:bg-[#1A2942] active:scale-95 transition-all flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#F2C94C]"
            >
              {digit}
            </button>
          ))}
          <div className="h-16 flex items-center justify-center text-[#94A3B8]">
            <ShieldCheck className="w-5 h-5 text-[#F2C94C]/70" />
          </div>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-16 rounded-2xl bg-[#131F33] border border-[#243656] text-xl font-bold font-mono text-white hover:bg-[#1A2942] active:scale-95 transition-all flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#F2C94C]"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleDelete}
            aria-label="Effacer le dernier chiffre"
            className="h-16 rounded-2xl bg-[#131F33] border border-[#243656] text-[#94A3B8] hover:text-white hover:bg-[#1A2942] active:scale-95 transition-all flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#F2C94C]"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
