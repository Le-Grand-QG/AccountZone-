import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Copy,
  ExternalLink,
  Check,
  Search,
  Share2,
  Loader2,
  Download,
  AlertTriangle,
  KeyRound,
} from 'lucide-react';
import type {
  AppSettings,
  MasterAccount,
  MessageTemplate,
  Subscriber,
  TemplateCategory,
  TemplateImage,
  TemplateKey,
} from '../types';
import {
  buildWhatsAppUrl,
  findLinkedMasterAccount,
  resolveTemplateMessage,
  templateUsesMasterAccountCredentials,
} from '../utils/logic';
import { filterTemplates, TEMPLATE_CATEGORIES } from '../utils/defaultTemplates';
import {
  copyImageToClipboard,
  downloadTemplateImage,
  shareTemplateTextOnly,
  shareTemplateWithImage,
} from '../lib/media';

interface WhatsAppModalProps {
  subscriber: Subscriber | null;
  templates: MessageTemplate[];
  settings: AppSettings;
  masterAccounts?: MasterAccount[];
  defaultTemplateKey?: TemplateKey;
  onClose: () => void;
  onCopy: (text: string, label?: string) => void;
  onShowToast?: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const MODAL_CATEGORIES: Array<TemplateCategory | 'Tous'> = ['Tous', ...TEMPLATE_CATEGORIES];

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  subscriber,
  templates,
  settings,
  masterAccounts = [],
  defaultTemplateKey = 'bienvenue',
  onClose,
  onCopy,
  onShowToast,
}) => {
  const [selectedKey, setSelectedKey] = useState<TemplateKey>(defaultTemplateKey);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [tplSearch, setTplSearch] = useState('');
  const [tplCategory, setTplCategory] = useState<TemplateCategory | 'Tous'>('Tous');
  const [selectedImageId, setSelectedImageId] = useState<string>('');
  const [sharing, setSharing] = useState(false);
  const [shareFallback, setShareFallback] = useState<{
    image: TemplateImage;
    text: string;
  } | null>(null);
  const [fallbackBusy, setFallbackBusy] = useState<'copy' | 'download' | null>(null);

  const safeTemplates = useMemo(
    () => (Array.isArray(templates) ? templates.filter(Boolean) : []),
    [templates]
  );

  const linkedAccount = useMemo(
    () => findLinkedMasterAccount(subscriber, masterAccounts),
    [subscriber, masterAccounts]
  );

  const filteredTemplates = useMemo(
    () => filterTemplates(safeTemplates, tplCategory, tplSearch),
    [safeTemplates, tplCategory, tplSearch]
  );

  const selectedTemplate = useMemo(
    () => safeTemplates.find((t) => t.key === selectedKey) ?? safeTemplates[0] ?? null,
    [safeTemplates, selectedKey]
  );

  const attachedImages = useMemo(
    () =>
      Array.isArray(selectedTemplate?.images)
        ? selectedTemplate.images.filter((img): img is TemplateImage => Boolean(img && img.url))
        : [],
    [selectedTemplate]
  );

  const activeImage = useMemo(() => {
    if (attachedImages.length === 0) return null;
    return attachedImages.find((img) => img.id === selectedImageId) ?? attachedImages[0];
  }, [attachedImages, selectedImageId]);

  useEffect(() => {
    if (!subscriber) return;
    const initialTpl =
      safeTemplates.find((t) => t.key === defaultTemplateKey) ?? safeTemplates[0] ?? null;
    setSelectedKey(initialTpl?.key ?? defaultTemplateKey);
    setTplSearch('');
    setTplCategory('Tous');
    setSelectedImageId(initialTpl?.images?.[0]?.id ?? '');
    setShareFallback(null);
    setDraft(
      initialTpl
        ? resolveTemplateMessage(initialTpl.content, {
            subscriber,
            accounts: masterAccounts,
            settings,
          })
        : ''
    );
    setCopied(false);
  }, [subscriber, defaultTemplateKey, safeTemplates, settings, masterAccounts]);

  if (!subscriber) return null;

  const missingLinkedAccountWarning = Boolean(
    selectedTemplate &&
      !linkedAccount &&
      templateUsesMasterAccountCredentials(selectedTemplate.content)
  );

  const handleSelectTemplate = (key: TemplateKey) => {
    setSelectedKey(key);
    const tpl = safeTemplates.find((t) => t.key === key);
    if (tpl) {
      setSelectedImageId(tpl.images?.[0]?.id ?? '');
      setDraft(
        resolveTemplateMessage(tpl.content, {
          subscriber,
          accounts: masterAccounts,
          settings,
        })
      );
    }
    setCopied(false);
  };

  const handleCopy = () => {
    onCopy(draft, 'Message copié !');
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleShare = async () => {
    setSharing(true);
    try {
      if (activeImage?.url) {
        const result = await shareTemplateWithImage(activeImage, draft);
        if (result === 'unsupported') {
          setShareFallback({ image: activeImage, text: draft });
        }
      } else {
        const result = await shareTemplateTextOnly(draft);
        if (result === 'unsupported') {
          onCopy(draft, 'Texte copié — collez-le dans WhatsApp !');
        }
      }
    } catch {
      onShowToast?.('Le partage n’est pas disponible sur ce navigateur.', 'error');
    } finally {
      setSharing(false);
    }
  };

  const waUrl = buildWhatsAppUrl(subscriber.whatsapp, draft);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] shadow-2xl overflow-hidden animate-az-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-[#243656] rounded-full mx-auto mt-2.5 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#243656]">
          <div className="min-w-0">
            <h2 id="wa-modal-title" className="text-lg font-bold text-white">
              Message WhatsApp
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 truncate">
              {subscriber.fullName} · {subscriber.platform} ·{' '}
              <span className="font-mono">{subscriber.whatsapp}</span>
            </p>
            {linkedAccount?.email && (
              <p className="text-[11px] text-[#86EFAC] mt-0.5 inline-flex items-center gap-1 truncate max-w-full">
                <KeyRound className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  Compte lié : {linkedAccount.label ? `${linkedAccount.label} · ` : ''}
                  {linkedAccount.email}
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre WhatsApp"
            className="w-10 h-10 rounded-xl bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto flex-1">
          {/* Quick Search + Category Filter */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={tplSearch}
                onChange={(e) => setTplSearch(e.target.value)}
                placeholder="Trouver un modèle (3A, 3C, /code, /login, 5, 6...)"
                aria-label="Rechercher un modèle WhatsApp"
                className="w-full h-9 pl-8 pr-8 rounded-xl bg-[#0B1320] border border-[#243656] text-xs text-white placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#F2C94C]"
              />
              {tplSearch && (
                <button
                  type="button"
                  onClick={() => setTplSearch('')}
                  aria-label="Effacer la recherche"
                  className="w-6 h-6 rounded-md text-[#94A3B8] hover:text-white flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {MODAL_CATEGORIES.map((cat) => {
                const active = tplCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setTplCategory(cat)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'bg-[#1A2942] text-[#F2C94C] border-[#F2C94C]/60'
                        : 'bg-transparent text-[#94A3B8] border-[#243656] hover:text-white'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Horizontal Template Selector */}
          <div>
            <span className="block text-[11px] font-medium text-[#94A3B8] mb-1.5">
              Choisir un modèle ({filteredTemplates.length})
            </span>
            {filteredTemplates.length === 0 ? (
              <p className="text-xs text-[#94A3B8] bg-[#0B1320] border border-[#243656] rounded-xl px-3 py-2">
                Aucun modèle ne correspond à ce filtre.
              </p>
            ) : (
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {filteredTemplates.map((tpl) => {
                  const active = tpl.key === selectedKey;
                  const hasImg = Array.isArray(tpl.images) && tpl.images.length > 0;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() => handleSelectTemplate(tpl.key)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[#F2C94C] text-[#0B1320] border-[#F2C94C]'
                          : 'bg-[#0B1320] text-[#94A3B8] border-[#243656] hover:text-white'
                      }`}
                    >
                      <span>{tpl.title}</span>
                      {hasImg && (
                        <span
                          className={`text-[10px] font-mono px-1 rounded ${
                            active ? 'bg-[#0B1320]/20 text-[#0B1320]' : 'bg-[#131F33] text-[#93C5FD]'
                          }`}
                        >
                          img
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Editable preview */}
          <div>
            <label
              htmlFor="wa-message-draft"
              className="block text-xs font-medium text-[#94A3B8] mb-1.5"
            >
              Aperçu modifiable avant envoi
            </label>
            <textarea
              id="wa-message-draft"
              rows={7}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm leading-relaxed text-white focus:outline-none focus:border-[#F2C94C] resize-y"
            />
            {missingLinkedAccountWarning && (
              <div className="mt-2 flex items-start gap-2 px-3 py-2 rounded-xl bg-[#EAB308]/12 border border-[#EAB308]/40 text-xs text-[#FDE68A]">
                <AlertTriangle className="w-4 h-4 text-[#EAB308] shrink-0 mt-0.5" />
                <span>
                  Associez un compte maître à cet abonné pour remplir automatiquement l’e-mail et le
                  mot de passe.
                </span>
              </div>
            )}
          </div>

          {/* Attached images selector (from Supabase Storage accountzone-media) */}
          {attachedImages.length > 0 && (
            <div className="p-3 rounded-xl bg-[#0B1320] border border-[#243656] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#E2E8F0]">
                  Images jointes au modèle ({attachedImages.length})
                </span>
                {activeImage && (
                  <span className="text-[10px] text-[#94A3B8] truncate max-w-[180px]">
                    {activeImage.label}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {attachedImages.map((img) => {
                  const selected = activeImage?.id === img.id;
                  return (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setSelectedImageId(img.id)}
                      className={`relative shrink-0 rounded-xl overflow-hidden border-2 transition-all ${
                        selected
                          ? 'border-[#F2C94C] shadow-[0_0_0_1px_rgba(242,201,76,0.3)]'
                          : 'border-[#243656] opacity-75 hover:opacity-100'
                      }`}
                      title={`Sélectionner : ${img.label}`}
                    >
                      <img
                        src={img.url}
                        alt={img.label}
                        className="w-16 h-12 object-cover bg-[#131F33]"
                      />
                      {selected && (
                        <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#F2C94C] text-[#0B1320] flex items-center justify-center">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleCopy}
              className="h-11 rounded-xl bg-[#0B1320] border border-[#243656] text-xs sm:text-sm font-semibold text-white hover:bg-[#1A2942] transition-colors flex items-center justify-center gap-2"
            >
              {copied ? (
                <Check className="w-4 h-4 text-[#22C55E]" />
              ) : (
                <Copy className="w-4 h-4 text-[#F2C94C]" />
              )}
              {copied ? 'Copié !' : 'Copier'}
            </button>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 rounded-xl bg-[#22C55E] text-[#0B1320] text-xs sm:text-sm font-bold hover:brightness-105 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              Ouvrir WhatsApp
            </a>

            {attachedImages.length > 0 && (
              <button
                type="button"
                onClick={handleShare}
                disabled={sharing}
                className="sm:col-span-2 h-11 rounded-xl az-gold-gradient text-xs sm:text-sm font-bold text-[#0B1320] hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {sharing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Share2 className="w-4 h-4" />
                )}
                Partager (Image + Texte)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Desktop / Fallback Share Modal (when navigator.share with files isn't supported) */}
      {shareFallback && (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setShareFallback(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] p-5 space-y-4 animate-az-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-base font-bold text-white truncate">
                  Partager sur WhatsApp (PC)
                </h3>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Ce navigateur ne supporte pas le partage direct de fichiers.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShareFallback(null)}
                aria-label="Fermer"
                className="w-9 h-9 rounded-xl bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl overflow-hidden bg-[#0B1320] border border-[#243656]">
              <img
                src={shareFallback.image.url}
                alt={shareFallback.image.label}
                className="w-full max-h-52 object-contain bg-[#0B1320]"
              />
              <p className="px-3 py-2 text-xs text-[#94A3B8] border-t border-[#243656]/70">
                {shareFallback.image.label}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={fallbackBusy !== null}
                onClick={async () => {
                  setFallbackBusy('copy');
                  try {
                    await copyImageToClipboard(shareFallback.image);
                    onShowToast?.('Image copiée ! Collez-la dans WhatsApp Web.');
                  } catch (err) {
                    onShowToast?.(
                      err instanceof Error ? err.message : 'Copie d’image impossible.',
                      'error'
                    );
                  } finally {
                    setFallbackBusy(null);
                  }
                }}
                className="h-11 px-3 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {fallbackBusy === 'copy' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copier image
              </button>

              <button
                type="button"
                disabled={fallbackBusy !== null}
                onClick={async () => {
                  setFallbackBusy('download');
                  try {
                    await downloadTemplateImage(shareFallback.image);
                    onShowToast?.('Image téléchargée !');
                  } catch {
                    onShowToast?.('Impossible de télécharger l’image.', 'error');
                  } finally {
                    setFallbackBusy(null);
                  }
                }}
                className="h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-white hover:border-[#F2C94C]/50 flex items-center justify-center gap-1.5 disabled:opacity-60"
              >
                {fallbackBusy === 'download' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-[#F2C94C]" />
                )}
                Télécharger image
              </button>
            </div>

            <button
              type="button"
              onClick={() => onCopy(shareFallback.text, 'Texte copié !')}
              className="w-full h-10 rounded-xl bg-[#0B1320] border border-[#22C55E]/40 text-xs font-bold text-[#4ADE80] hover:bg-[#22C55E]/10 flex items-center justify-center gap-1.5"
            >
              <Copy className="w-3.5 h-3.5" />
              Copier aussi le texte
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
