import React, { useEffect, useState } from 'react';
import { X, AlertTriangle, Check, Pipette } from 'lucide-react';
import type { ServiceDefinition } from '../types';
import { formatCFA, SERVICE_COLOR_PRESETS, validateNewService } from '../utils/logic';

interface ServiceModalProps {
  isOpen: boolean;
  existingServices: ServiceDefinition[];
  onClose: () => void;
  onAdd: (service: ServiceDefinition) => void;
}

export const ServiceModal: React.FC<ServiceModalProps> = ({
  isOpen,
  existingServices,
  onClose,
  onAdd,
}) => {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('1500');
  const [color, setColor] = useState(SERVICE_COLOR_PRESETS[0]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setName('');
    setPrice('1500');
    setColor(SERVICE_COLOR_PRESETS[0]);
    setError('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateNewService(name, price, color, existingServices);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    onAdd(result.service);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="srv-modal-title"
    >
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] shadow-2xl overflow-hidden animate-az-slide-up">
        <div className="w-10 h-1.5 bg-[#243656] rounded-full mx-auto mt-2.5 sm:hidden" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#243656]">
          <div>
            <h2 id="srv-modal-title" className="text-lg font-bold text-white">
              Nouveau service
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Disponible partout : abonnés, comptes, filtres et graphiques
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-10 h-10 rounded-xl bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-sm text-[#FCA5A5]">
              <AlertTriangle className="w-4 h-4 shrink-0 text-[#EF4444]" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="srv-name" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Nom du service *
            </label>
            <input
              id="srv-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex : Spotify, Disney+, YouTube Premium"
              maxLength={32}
              className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C]"
            />
          </div>

          <div>
            <label htmlFor="srv-price" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Prix mensuel par défaut (F CFA) *
            </label>
            <input
              id="srv-price"
              type="number"
              min={0}
              step={50}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="1500"
              className="w-full h-11 px-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-white focus:outline-none focus:border-[#F2C94C]"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-[#94A3B8] mb-2">
              Couleur de l’étiquette / pastille
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {SERVICE_COLOR_PRESETS.map((preset) => {
                const active = color.toLowerCase() === preset.toLowerCase();
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setColor(preset)}
                    aria-label={`Choisir la couleur ${preset}`}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform ${
                      active ? 'ring-2 ring-white scale-110' : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: preset }}
                  >
                    {active && <Check className="w-4 h-4 text-white drop-shadow" />}
                  </button>
                );
              })}
              {(() => {
                const isCustom = !SERVICE_COLOR_PRESETS.some(
                  (preset) => preset.toLowerCase() === color.toLowerCase()
                );
                return (
                  <label
                    title="Couleur personnalisée"
                    className={`relative w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                      isCustom
                        ? 'ring-2 ring-white scale-110 border-transparent'
                        : 'border border-dashed border-[#F2C94C]/60 bg-[#0B1320] text-[#F2C94C] hover:border-[#F2C94C] hover:scale-105'
                    }`}
                    style={isCustom ? { backgroundColor: color } : undefined}
                  >
                    <Pipette className={`w-4 h-4 ${isCustom ? 'text-white drop-shadow' : ''}`} />
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      aria-label="Sélecteur de couleur personnalisé"
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    />
                  </label>
                );
              })()}
            </div>
          </div>

          {/* Live Preview */}
          <div className="p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] flex items-center justify-between">
            <span className="text-xs text-[#94A3B8]">Aperçu</span>
            <span
              className="inline-flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-bold"
              style={{
                backgroundColor: `${color}22`,
                color: color,
              }}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
              {name.trim() || 'Nom du service'} · {formatCFA(Number(price) || 0)}
            </span>
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 h-12 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="flex-[1.4] h-12 rounded-xl az-gold-gradient text-sm font-bold text-[#0B1320] hover:opacity-95 active:scale-[0.98] transition-all"
            >
              Créer le service
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
