import React, { useEffect, useState } from 'react';
import { X, Copy, ExternalLink, Check } from 'lucide-react';
import type {
  AppSettings,
  MasterAccount,
  MessageTemplate,
  Subscriber,
  TemplateKey,
} from '../types';
import { buildWhatsAppUrl, interpolateTemplate } from '../utils/logic';

interface WhatsAppModalProps {
  subscriber: Subscriber | null;
  templates: MessageTemplate[];
  settings: AppSettings;
  masterAccounts?: MasterAccount[];
  defaultTemplateKey?: TemplateKey;
  onClose: () => void;
  onCopy: (text: string, label?: string) => void;
}

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  subscriber,
  templates,
  settings,
  masterAccounts = [],
  defaultTemplateKey = 'bienvenue',
  onClose,
  onCopy,
}) => {
  const [selectedKey, setSelectedKey] = useState<TemplateKey>(defaultTemplateKey);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);

  const linkedAccount = subscriber
    ? masterAccounts.find((a) => a.id === subscriber.masterAccountId) ?? null
    : null;

  useEffect(() => {
    if (!subscriber) return;
    setSelectedKey(defaultTemplateKey);
    const tpl = templates.find((t) => t.key === defaultTemplateKey) ?? templates[0];
    setDraft(tpl ? interpolateTemplate(tpl.content, subscriber, settings, linkedAccount) : '');
    setCopied(false);
  }, [subscriber, defaultTemplateKey, templates, settings, linkedAccount]);

  if (!subscriber) return null;

  const handleSelectTemplate = (key: TemplateKey) => {
    setSelectedKey(key);
    const tpl = templates.find((t) => t.key === key);
    if (tpl) setDraft(interpolateTemplate(tpl.content, subscriber, settings, linkedAccount));
    setCopied(false);
  };

  const handleCopy = () => {
    onCopy(draft, 'Message copié !');
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const waUrl = buildWhatsAppUrl(subscriber.whatsapp, draft);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
    >
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] shadow-2xl overflow-hidden animate-az-slide-up">
        <div className="w-10 h-1.5 bg-[#243656] rounded-full mx-auto mt-2.5 sm:hidden" />
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#243656]">
          <div>
            <h2 id="wa-modal-title" className="text-lg font-bold text-white">
              Message WhatsApp
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              {subscriber.fullName} · <span className="font-mono">{subscriber.whatsapp}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre WhatsApp"
            className="w-10 h-10 rounded-xl bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div>
            <span className="block text-xs font-medium text-[#94A3B8] mb-2">
              Choisir un modèle
            </span>
            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {templates.map((tpl) => {
                const active = tpl.key === selectedKey;
                return (
                  <button
                    key={tpl.key}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.key)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'bg-[#F2C94C] text-[#0B1320] border-[#F2C94C]'
                        : 'bg-[#0B1320] text-[#94A3B8] border-[#243656] hover:text-white'
                    }`}
                  >
                    {tpl.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="wa-message-draft" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Aperçu modifiable avant envoi
            </label>
            <textarea
              id="wa-message-draft"
              rows={8}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm leading-relaxed text-white focus:outline-none focus:border-[#F2C94C] resize-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 h-12 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-white hover:bg-[#1A2942] transition-colors flex items-center justify-center gap-2"
            >
              {copied ? <Check className="w-4 h-4 text-[#22C55E]" /> : <Copy className="w-4 h-4 text-[#F2C94C]" />}
              {copied ? 'Copié !' : 'Copier'}
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-[1.4] h-12 rounded-xl bg-[#22C55E] text-[#0B1320] text-sm font-bold hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              Ouvrir WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
