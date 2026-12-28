import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Share2,
  Trash2,
  User,
  KeyRound,
  X,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  AppSettings,
  MasterAccount,
  MessageTemplate,
  Subscriber,
  TemplateCategory,
  TemplateImage,
} from '../types';
import {
  filterTemplates,
  restoreDefaultTemplates,
  TEMPLATE_CATEGORIES,
  TEMPLATE_CATEGORY_COLORS,
} from '../utils/defaultTemplates';
import { renderQuickReplyText } from '../utils/logic';
import {
  copyImageToClipboard,
  deleteTemplateImageFromStorage,
  downloadTemplateImage,
  isImageSharedAcrossTemplates,
  shareTemplateTextOnly,
  shareTemplateWithImage,
  uploadTemplateImage,
} from '../lib/media';
import { ConfirmModal } from './ConfirmModal';
import { TemplateEditorModal } from './TemplateEditorModal';

interface TemplatesViewProps {
  templates: MessageTemplate[];
  subscribers: Subscriber[];
  masterAccounts: MasterAccount[];
  settings: AppSettings;
  userId: string;
  onUpdateTemplates: (templates: MessageTemplate[], toastText?: string) => void;
  onCopy: (text: string, label?: string) => void;
  onShowToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

const ALL_CATEGORIES: Array<TemplateCategory | 'Tous'> = ['Tous', ...TEMPLATE_CATEGORIES];

export const TemplatesView: React.FC<TemplatesViewProps> = ({
  templates,
  subscribers,
  masterAccounts,
  settings,
  userId,
  onUpdateTemplates,
  onCopy,
  onShowToast,
}) => {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<TemplateCategory | 'Tous'>('Tous');
  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');

  // Per-card selected image index & expanded state
  const [selectedImgMap, setSelectedImgMap] = useState<Record<string, string>>({});
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [quickUploadingKey, setQuickUploadingKey] = useState<string | null>(null);
  const [sharingKey, setSharingKey] = useState<string | null>(null);

  // Quick file upload from card "+"
  const quickUploadInputRef = useRef<HTMLInputElement>(null);
  const quickUploadTargetKeyRef = useRef<string | null>(null);

  // Modals
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTpl, setEditingTpl] = useState<MessageTemplate | null>(null);
  const [confirmDeleteTpl, setConfirmDeleteTpl] = useState<MessageTemplate | null>(null);
  const [confirmRestoreDefaults, setConfirmRestoreDefaults] = useState(false);
  const [shareFallback, setShareFallback] = useState<{
    template: MessageTemplate;
    image: TemplateImage;
    text: string;
  } | null>(null);
  const [fallbackBusy, setFallbackBusy] = useState<'copy' | 'download' | null>(null);

  const safeTemplates = useMemo(
    () => (Array.isArray(templates) ? templates.filter(Boolean) : []),
    [templates]
  );
  const safeSubscribers = useMemo(
    () => (Array.isArray(subscribers) ? subscribers.filter(Boolean) : []),
    [subscribers]
  );
  const safeAccounts = useMemo(
    () => (Array.isArray(masterAccounts) ? masterAccounts.filter(Boolean) : []),
    [masterAccounts]
  );

  const selectedSub = useMemo(
    () => safeSubscribers.find((s) => s?.id === selectedSubId) ?? null,
    [safeSubscribers, selectedSubId]
  );

  const selectedAccount = useMemo(
    () => safeAccounts.find((a) => a?.id === selectedAccountId) ?? null,
    [safeAccounts, selectedAccountId]
  );

  const filteredTemplates = useMemo(
    () => filterTemplates(safeTemplates, activeCategory, search),
    [safeTemplates, activeCategory, search]
  );

  const handleSubscriberChange = (subId: string) => {
    setSelectedSubId(subId);
    if (!subId) return;
    const sub = safeSubscribers.find((s) => s?.id === subId);
    if (sub?.masterAccountId) {
      setSelectedAccountId(sub.masterAccountId);
    }
  };

  const getActiveImage = (tpl: MessageTemplate): TemplateImage | null => {
    const imgs = Array.isArray(tpl?.images) ? tpl.images.filter(Boolean) : [];
    if (imgs.length === 0) return null;
    const selectedId = selectedImgMap[tpl.key];
    return imgs.find((i) => i?.id === selectedId) ?? imgs[0] ?? null;
  };

  const handleCopyText = (tpl: MessageTemplate) => {
    try {
      const text = renderQuickReplyText(tpl?.content ?? '', settings, selectedSub, selectedAccount);
      onCopy(text, 'Copié !');
      setCopiedKey(tpl.key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === tpl.key ? null : curr));
      }, 1600);
    } catch {
      onShowToast('Impossible de copier ce modèle.', 'error');
    }
  };

  const handleShare = async (tpl: MessageTemplate) => {
    setSharingKey(tpl.key);
    try {
      const text = renderQuickReplyText(tpl?.content ?? '', settings, selectedSub, selectedAccount);
      const activeImg = getActiveImage(tpl);
      if (activeImg?.url) {
        const result = await shareTemplateWithImage(activeImg, text);
        if (result === 'unsupported') {
          setShareFallback({ template: tpl, image: activeImg, text });
        }
      } else {
        const result = await shareTemplateTextOnly(text);
        if (result === 'unsupported') {
          onCopy(text, 'Texte copié — collez-le dans WhatsApp !');
        }
      }
    } catch {
      onShowToast('Le partage n’est pas disponible sur ce navigateur.', 'error');
    } finally {
      setSharingKey(null);
    }
  };

  const handleTriggerQuickUpload = (tplKey: string) => {
    try {
      quickUploadTargetKeyRef.current = tplKey;
      if (!quickUploadInputRef.current) {
        onShowToast('Sélecteur de fichier indisponible sur cet appareil.', 'error');
        return;
      }
      quickUploadInputRef.current.click();
    } catch {
      onShowToast('Impossible d’ouvrir le sélecteur d’image.', 'error');
    }
  };

  const handleQuickFileSelected = async (fileList: FileList | null) => {
    const targetKey = quickUploadTargetKeyRef.current;
    quickUploadTargetKeyRef.current = null;
    if (!targetKey || !fileList || fileList.length === 0) return;

    const targetTpl = templates.find((t) => t.key === targetKey);
    if (!targetTpl) return;

    setQuickUploadingKey(targetKey);
    try {
      const files = Array.from(fileList);
      const uploaded: TemplateImage[] = [];
      for (const file of files) {
        const label =
          targetTpl.recommendedImage && (targetTpl.images?.length ?? 0) === 0 && files.length === 1
            ? targetTpl.recommendedImage
            : undefined;
        const img = await uploadTemplateImage(userId, file, label);
        uploaded.push(img);
      }
      const nextTemplates = templates.map((t) =>
        t.key === targetKey ? { ...t, images: [...(t.images ?? []), ...uploaded] } : t
      );
      onUpdateTemplates(
        nextTemplates,
        uploaded.length > 1
          ? `${uploaded.length} images ajoutées !`
          : 'Image compressée et ajoutée !'
      );
      if (uploaded[0]) {
        setSelectedImgMap((prev) => ({ ...prev, [targetKey]: uploaded[0].id }));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Échec de l’envoi de l’image.';
      onShowToast(msg, 'error');
    } finally {
      setQuickUploadingKey(null);
    }
  };

  const handleSaveTemplate = (saved: MessageTemplate, isNew: boolean) => {
    const next = isNew
      ? [saved, ...templates]
      : templates.map((t) => (t.key === saved.key ? saved : t));
    onUpdateTemplates(next, isNew ? 'Nouveau modèle créé !' : 'Modèle mis à jour !');
  };

  const handleConfirmDeleteTemplate = async () => {
    if (!confirmDeleteTpl) return;
    const target = confirmDeleteTpl;
    setConfirmDeleteTpl(null);

    try {
      // Clean up unshared storage files cleanly
      for (const img of Array.isArray(target.images) ? target.images : []) {
        if (img?.path && !isImageSharedAcrossTemplates(safeTemplates, img.path, target.key)) {
          try {
            await deleteTemplateImageFromStorage(img.path);
          } catch {
            // Non-blocking: still delete template record locally & cloud
          }
        }
      }

      onUpdateTemplates(
        safeTemplates.filter((t) => t.key !== target.key),
        'Modèle supprimé.'
      );
    } catch {
      onShowToast('Impossible de supprimer ce modèle.', 'error');
    }
  };

  const handleConfirmRestoreDefaults = () => {
    try {
      const restored = restoreDefaultTemplates(safeTemplates);
      onUpdateTemplates(restored, 'Modèles par défaut restaurés (vos images et modèles perso sont conservés) !');
      setConfirmRestoreDefaults(false);
      setEditorOpen(false);
      setEditingTpl(null);
    } catch {
      onShowToast('Impossible de restaurer les modèles par défaut.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      {/* Hidden quick upload input for card "+" button */}
      <input
        ref={quickUploadInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          handleQuickFileSelected(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="text-base font-bold text-white">
            Réponses rapides WhatsApp{' '}
            <span className="text-xs font-mono text-[#94A3B8]">({filteredTemplates.length})</span>
          </h2>
          <p className="text-xs text-[#94A3B8]">
            Copiez en 1 tap avec emojis et partagez vos guides visuels
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setConfirmRestoreDefaults(true)}
            title="Restaurer les 22 modèles par défaut sans effacer vos modèles perso ni vos images"
            className="h-10 px-3 rounded-xl bg-[#131F33] border border-[#243656] text-xs font-semibold text-[#94A3B8] hover:text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Restaurer par défaut</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTpl(null);
              setEditorOpen(true);
            }}
            className="h-10 px-3.5 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] flex items-center gap-1.5 hover:opacity-95 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            Nouveau modèle
          </button>
        </div>
      </div>

      {/* Search + Pre-fill Controls */}
      <div className="p-3.5 rounded-2xl bg-[#131F33] border border-[#243656] space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par titre, raccourci (/code, /tv...) ou contenu..."
            aria-label="Rechercher un modèle WhatsApp"
            className="w-full h-11 pl-10 pr-9 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white placeholder-[#94A3B8]/60 focus:outline-none focus:border-[#F2C94C]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Effacer la recherche"
              className="w-7 h-7 rounded-lg text-[#94A3B8] hover:text-white flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <label className="block">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#94A3B8] mb-1">
              <User className="w-3 h-3 text-[#F2C94C]" />
              Pré-remplir avec un abonné (optionnel)
            </span>
            <select
              value={selectedSubId}
              onChange={(e) => handleSubscriberChange(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs text-white focus:outline-none focus:border-[#F2C94C]"
            >
              <option value="">Aucun abonné sélectionné</option>
              {subscribers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — {s.platform} ({s.profileName})
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="flex items-center gap-1.5 text-[11px] font-medium text-[#94A3B8] mb-1">
              <KeyRound className="w-3 h-3 text-[#F2C94C]" />
              Compte maître (optionnel)
            </span>
            <select
              value={selectedAccountId}
              onChange={(e) => setSelectedAccountId(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs text-white focus:outline-none focus:border-[#F2C94C]"
            >
              <option value="">Aucun compte maître sélectionné</option>
              {masterAccounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label} — {a.email}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Category Filter Pills (same style as SubscribersView) */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {ALL_CATEGORIES.map((cat) => {
          const active = activeCategory === cat;
          const count =
            cat === 'Tous'
              ? safeTemplates.length
              : safeTemplates.filter((t) => (t?.category ?? 'Perso') === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`h-9 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'bg-[#F2C94C] text-[#0B1320] border-[#F2C94C]'
                  : 'bg-[#131F33] text-[#94A3B8] border-[#243656] hover:text-white'
              }`}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* Empty Search State */}
      {filteredTemplates.length === 0 ? (
        <div className="p-10 rounded-2xl bg-[#131F33] border border-[#243656] text-center space-y-2">
          <p className="text-sm font-bold text-white">Aucun modèle trouvé</p>
          <p className="text-xs text-[#94A3B8]">
            Essayez un autre mot-clé, un autre raccourci ou changez de catégorie.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
          {filteredTemplates.map((tpl) => {
            const tplCategory: TemplateCategory = tpl?.category ?? 'Perso';
            const catColor = TEMPLATE_CATEGORY_COLORS[tplCategory] ?? '#F2C94C';
            const renderedText = renderQuickReplyText(
              tpl?.content ?? '',
              settings,
              selectedSub,
              selectedAccount
            );
            const imgs = Array.isArray(tpl?.images) ? tpl.images.filter(Boolean) : [];
            const activeImg = getActiveImage(tpl);
            const isExpanded = Boolean(expandedMap[tpl.key]);
            const isLongText = (renderedText ?? '').split('\n').length > 5 || (renderedText ?? '').length > 260;
            const isCopied = copiedKey === tpl.key;
            const isUploadingHere = quickUploadingKey === tpl.key;
            const isSharingHere = sharingKey === tpl.key;

            return (
              <article
                key={tpl.key}
                className="p-4 rounded-2xl bg-[#131F33] border border-[#243656] hover:border-[#334C78] transition-colors flex flex-col gap-3"
              >
                {/* Card Header: Category + Shortcut + Title */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                        style={{
                          backgroundColor: `${catColor}22`,
                          color: catColor,
                        }}
                      >
                        {tplCategory}
                      </span>
                      {tpl.shortcut && (
                        <span className="px-2 py-0.5 rounded-md bg-[#0B1320] border border-[#F2C94C]/30 text-[10px] font-mono font-bold text-[#F2C94C]">
                          {tpl.shortcut}
                        </span>
                      )}
                      {imgs.length > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#0B1320] text-[10px] font-semibold text-[#93C5FD]">
                          <ImageIcon className="w-2.5 h-2.5" />
                          {imgs.length}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-white leading-snug">{tpl.title}</h3>
                  </div>

                  {/* Quick Edit / Delete Icons */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTriggerQuickUpload(tpl.key)}
                      disabled={isUploadingHere}
                      aria-label={`Ajouter une image à ${tpl.title}`}
                      title="Ajouter une image guide"
                      className="w-8 h-8 rounded-lg bg-[#0B1320] border border-[#243656] text-[#94A3B8] hover:text-[#F2C94C] hover:border-[#F2C94C]/45 flex items-center justify-center transition-colors disabled:opacity-50"
                    >
                      {isUploadingHere ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F2C94C]" />
                      ) : (
                        <ImagePlus className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTpl(tpl);
                        setEditorOpen(true);
                      }}
                      aria-label={`Modifier ${tpl.title}`}
                      title="Modifier"
                      className="w-8 h-8 rounded-lg bg-[#0B1320] border border-[#243656] text-[#94A3B8] hover:text-white flex items-center justify-center transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTpl(tpl)}
                      aria-label={`Supprimer ${tpl.title}`}
                      title="Supprimer"
                      className="w-8 h-8 rounded-lg bg-[#0B1320] border border-[#243656] text-[#94A3B8] hover:text-[#EF4444] hover:border-[#EF4444]/40 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Message Preview */}
                <div className="p-3 rounded-xl bg-[#0B1320] border border-[#243656]/80">
                  <p
                    className={`text-xs text-[#E2E8F0] whitespace-pre-wrap leading-relaxed break-words ${
                      !isExpanded && isLongText ? 'line-clamp-5' : ''
                    }`}
                  >
                    {renderedText}
                  </p>
                  {isLongText && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMap((prev) => ({ ...prev, [tpl.key]: !prev[tpl.key] }))
                      }
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#F2C94C] hover:underline"
                    >
                      {isExpanded ? (
                        <>
                          Réduire <ChevronUp className="w-3 h-3" />
                        </>
                      ) : (
                        <>
                          Voir tout le message <ChevronDown className="w-3 h-3" />
                        </>
                      )}
                    </button>
                  )}
                </div>

                {/* Attached Images Thumbnails OR Recommended Image Hint */}
                {imgs.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {imgs.map((img) => {
                        const selected = activeImg?.id === img.id;
                        return (
                          <button
                            key={img.id}
                            type="button"
                            onClick={() =>
                              setSelectedImgMap((prev) => ({ ...prev, [tpl.key]: img.id }))
                            }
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
                              className="w-16 h-12 object-cover bg-[#0B1320]"
                            />
                            {selected && (
                              <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-[#F2C94C] text-[#0B1320] flex items-center justify-center">
                                <Check className="w-2.5 h-2.5 stroke-[3]" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => handleTriggerQuickUpload(tpl.key)}
                        disabled={isUploadingHere}
                        aria-label={`Ajouter une autre image à ${tpl.title}`}
                        className="w-12 h-12 shrink-0 rounded-xl border border-dashed border-[#243656] hover:border-[#F2C94C]/60 bg-[#0B1320] text-[#94A3B8] hover:text-[#F2C94C] flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    {activeImg && (
                      <p className="text-[11px] text-[#94A3B8] truncate">
                        Visuel sélectionné :{' '}
                        <span className="text-white font-semibold">{activeImg.label}</span>
                      </p>
                    )}
                  </div>
                ) : tpl.recommendedImage ? (
                  <button
                    type="button"
                    onClick={() => handleTriggerQuickUpload(tpl.key)}
                    disabled={isUploadingHere}
                    className="w-full text-left flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F2C94C]/8 border border-dashed border-[#F2C94C]/35 hover:bg-[#F2C94C]/12 transition-colors"
                  >
                    <span className="text-[11px] text-[#FDE68A] leading-snug">
                      Image conseillée :{' '}
                      <strong className="text-white">{tpl.recommendedImage}</strong> — Appuyez sur{' '}
                      <strong className="text-[#F2C94C]">+</strong> pour l’ajouter
                    </span>
                    <span className="w-6 h-6 rounded-lg bg-[#F2C94C]/20 text-[#F2C94C] flex items-center justify-center shrink-0">
                      {isUploadingHere ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                      )}
                    </span>
                  </button>
                ) : null}

                {/* Direct Action Bar */}
                <div className="flex items-center gap-2 pt-0.5 mt-auto">
                  <button
                    type="button"
                    onClick={() => handleCopyText(tpl)}
                    className="flex-1 h-10 px-3 rounded-xl az-gold-gradient text-xs font-bold text-[#0B1320] flex items-center justify-center gap-1.5 hover:opacity-95 active:scale-[0.99] transition-all whitespace-nowrap"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        Copié !
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copier texte
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShare(tpl)}
                    disabled={isSharingHere}
                    className="flex-1 h-10 px-3 rounded-xl bg-[#0B1320] border border-[#22C55E]/45 text-xs font-bold text-[#4ADE80] hover:bg-[#22C55E]/10 flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60"
                  >
                    {isSharingHere ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                    {activeImg ? 'Partager' : 'Partager'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Editor Modal (Create / Edit) */}
      <TemplateEditorModal
        isOpen={editorOpen}
        editing={editingTpl}
        allTemplates={templates}
        userId={userId}
        settings={settings}
        previewSubscriber={selectedSub}
        previewAccount={selectedAccount}
        onClose={() => {
          setEditorOpen(false);
          setEditingTpl(null);
        }}
        onSave={handleSaveTemplate}
        onRequestRestoreDefaults={() => setConfirmRestoreDefaults(true)}
        onShowToast={onShowToast}
      />

      {/* Delete Template Confirmation */}
      <ConfirmModal
        isOpen={Boolean(confirmDeleteTpl)}
        title="Supprimer ce modèle ?"
        message={
          confirmDeleteTpl ? (
            <>
              Voulez-vous vraiment supprimer{' '}
              <strong className="text-white">{confirmDeleteTpl.title}</strong> ?
              {(confirmDeleteTpl.images?.length ?? 0) > 0 &&
                ' Les images liées non utilisées ailleurs seront aussi supprimées.'}
            </>
          ) : null
        }
        cancelLabel="Annuler"
        confirmLabel="Oui, supprimer"
        onCancel={() => setConfirmDeleteTpl(null)}
        onConfirm={handleConfirmDeleteTemplate}
      />

      {/* Restore Defaults Confirmation */}
      <ConfirmModal
        isOpen={confirmRestoreDefaults}
        variant="warning"
        title="Restaurer les modèles par défaut ?"
        message="Les 22 modèles d’origine seront rechargés avec leurs textes et raccourcis enrichis. Vos modèles personnalisés et toutes vos images déjà attachées seront conservés."
        doubleConfirmLabel="Je confirme vouloir restaurer les 22 modèles par défaut (mes modèles perso et mes images restent conservés)"
        cancelLabel="Annuler"
        confirmLabel="Restaurer les 22 modèles"
        onCancel={() => setConfirmRestoreDefaults(false)}
        onConfirm={handleConfirmRestoreDefaults}
      />

      {/* Desktop / Fallback Share Modal (when navigator.share with files isn't supported) */}
      {shareFallback && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-fallback-title"
          onClick={() => setShareFallback(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] p-5 space-y-4 animate-az-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 id="share-fallback-title" className="text-base font-bold text-white truncate">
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
                    onShowToast('Image copiée ! Collez-la dans WhatsApp Web.');
                  } catch (err) {
                    onShowToast(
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
                    onShowToast('Image téléchargée !');
                  } catch {
                    onShowToast('Impossible de télécharger l’image.', 'error');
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

            <p className="text-[11px] text-[#94A3B8] text-center">
              Astuce : collez d’abord l’image dans WhatsApp Web/Desktop, puis collez le texte en légende.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
