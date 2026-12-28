import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Save,
  ImagePlus,
  Loader2,
  Trash2,
  FolderOpen,
  Check,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import type {
  AppSettings,
  MasterAccount,
  MessageTemplate,
  Subscriber,
  TemplateCategory,
  TemplateImage,
} from '../types';
import { buildShortcutSlug, TEMPLATE_CATEGORIES } from '../utils/defaultTemplates';
import { resolveTemplateMessage, uid } from '../utils/logic';
import {
  deleteTemplateImageFromStorage,
  isImageSharedAcrossTemplates,
  listLibraryImages,
  uploadTemplateImage,
} from '../lib/media';
import { ConfirmModal } from './ConfirmModal';

const EDITOR_VARIABLES = [
  '{nom}',
  '{telephone}',
  '{plateforme}',
  '{appareil}',
  '{duree}',
  '{profil}',
  '{pin}',
  '{date_debut}',
  '{date_fin}',
  '{montant}',
  '{remise}',
  '{orange}',
  '{mtn}',
  '{wave}',
  '{nom_compte}',
  '{email}',
  '{mdp}',
];

interface TemplateEditorModalProps {
  isOpen: boolean;
  editing: MessageTemplate | null;
  allTemplates: MessageTemplate[];
  userId: string;
  settings: AppSettings;
  previewSubscriber: Subscriber | null;
  previewAccount: MasterAccount | null;
  onClose: () => void;
  onSave: (template: MessageTemplate, isNew: boolean) => void;
  onRequestRestoreDefaults?: () => void;
  onShowToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
}

export const TemplateEditorModal: React.FC<TemplateEditorModalProps> = ({
  isOpen,
  editing,
  allTemplates,
  userId,
  settings,
  previewSubscriber,
  previewAccount,
  onClose,
  onSave,
  onRequestRestoreDefaults,
  onShowToast,
}) => {
  const isNew = !editing;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = useState('');
  const [shortcut, setShortcut] = useState('');
  const [category, setCategory] = useState<TemplateCategory>('Perso');
  const [description, setDescription] = useState('');
  const [recommendedImage, setRecommendedImage] = useState('');
  const [content, setContent] = useState('');
  const [images, setImages] = useState<TemplateImage[]>([]);
  const [imageLabelDraft, setImageLabelDraft] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmRemoveImage, setConfirmRemoveImage] = useState<TemplateImage | null>(null);
  const [removingImage, setRemovingImage] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editing) {
      setTitle(editing.title ?? '');
      setShortcut(editing.shortcut ?? '');
      setCategory(editing.category ?? 'Perso');
      setDescription(editing.description ?? '');
      setRecommendedImage(editing.recommendedImage ?? '');
      setContent(typeof editing.content === 'string' ? editing.content : '');
      setImages(Array.isArray(editing.images) ? editing.images.filter(Boolean) : []);
    } else {
      setTitle('');
      setShortcut('');
      setCategory('Perso');
      setDescription('');
      setRecommendedImage('');
      setContent('');
      setImages([]);
    }
    setImageLabelDraft('');
    setUploadError(null);
    setFormError(null);
    setLibraryOpen(false);
  }, [isOpen, editing]);

  if (!isOpen) return null;

  const libraryImages = listLibraryImages(allTemplates);
  const attachedPaths = new Set(images.map((i) => i.path || i.url));

  const insertVariable = (variable: string) => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${variable}`);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const next = content.slice(0, start) + variable + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + variable.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    setUploading(true);
    try {
      const files = Array.from(fileList);
      const uploaded: TemplateImage[] = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const customLabel =
          imageLabelDraft.trim() && files.length > 1
            ? `${imageLabelDraft.trim()} ${i + 1}`
            : imageLabelDraft.trim() || undefined;
        const img = await uploadTemplateImage(userId, f, customLabel);
        uploaded.push(img);
      }
      setImages((prev) => [...prev, ...uploaded]);
      setImageLabelDraft('');
      onShowToast(
        uploaded.length > 1
          ? `${uploaded.length} images ajoutées au modèle !`
          : 'Image compressée et ajoutée au modèle !'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de l’envoi de l’image.';
      setUploadError(msg);
      onShowToast(msg, 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleAttachFromLibrary = (libImg: TemplateImage) => {
    if (attachedPaths.has(libImg.path || libImg.url)) {
      onShowToast('Cette image est déjà attachée à ce modèle.', 'info');
      return;
    }
    setImages((prev) => [
      ...prev,
      {
        ...libImg,
        id: uid('img'),
      },
    ]);
    onShowToast(`Image « ${libImg.label} » réutilisée !`);
  };

  const handleConfirmDeleteImage = async () => {
    if (!confirmRemoveImage) return;
    setRemovingImage(true);
    const target = confirmRemoveImage;
    try {
      const sharedElsewhere = isImageSharedAcrossTemplates(
        allTemplates,
        target.path,
        editing?.key
      );
      const duplicatedHere = images.filter((i) => i.path === target.path).length > 1;
      if (!sharedElsewhere && !duplicatedHere && target.path) {
        try {
          await deleteTemplateImageFromStorage(target.path);
        } catch {
          // Still allow detaching from template if file was already removed remotely
          onShowToast('Image retirée du modèle (fichier cloud déjà absent).', 'info');
        }
      }
      setImages((prev) => prev.filter((i) => i.id !== target.id));
      onShowToast('Image supprimée.', 'info');
    } finally {
      setRemovingImage(false);
      setConfirmRemoveImage(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle) {
      setFormError('Veuillez saisir un titre pour ce modèle.');
      return;
    }
    if (!cleanContent) {
      setFormError('Veuillez saisir le texte du message.');
      return;
    }
    setFormError(null);

    const normalizedShortcut = shortcut.trim() ? buildShortcutSlug(shortcut) : '';
    const template: MessageTemplate = {
      key: editing?.key ?? uid('tpl'),
      title: cleanTitle,
      description:
        description.trim() ||
        editing?.description ||
        (isNew ? 'Réponse rapide personnalisée' : ''),
      content: cleanContent,
      category,
      shortcut: normalizedShortcut,
      recommendedImage: recommendedImage.trim() || undefined,
      images,
      isCustom: editing ? editing.isCustom : true,
    };

    onSave(template, isNew);
    onClose();
  };

  const previewText = resolveTemplateMessage(content || 'Votre aperçu apparaîtra ici...', {
    subscriber: previewSubscriber,
    masterAccount: previewAccount,
    settings,
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-az-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tpl-editor-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-[#131F33] border border-[#243656] shadow-2xl overflow-hidden animate-az-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-[#243656] rounded-full mx-auto mt-2.5 sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#243656]">
          <div className="min-w-0">
            <h2 id="tpl-editor-modal-title" className="text-lg font-bold text-white truncate">
              {isNew ? 'Nouveau modèle WhatsApp' : 'Modifier le modèle'}
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 truncate">
              Texte avec emojis, variables dynamiques et images guides
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer l’éditeur de modèle"
            className="w-9 h-9 rounded-xl bg-[#0B1320] border border-[#243656] flex items-center justify-center text-[#94A3B8] hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 p-5 space-y-4">
          {formError && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/40 text-xs text-[#FCA5A5]">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Basic info */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6">
              <label htmlFor="tpl-title" className="block text-xs font-medium text-[#94A3B8] mb-1">
                Titre du modèle *
              </label>
              <input
                id="tpl-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex : Offre week-end 4K"
                className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C]"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="tpl-shortcut" className="block text-xs font-medium text-[#94A3B8] mb-1">
                Raccourci
              </label>
              <input
                id="tpl-shortcut"
                type="text"
                value={shortcut}
                onChange={(e) => setShortcut(e.target.value)}
                placeholder="/offre"
                className="w-full h-11 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-mono text-[#F2C94C] placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C]"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="tpl-category" className="block text-xs font-medium text-[#94A3B8] mb-1">
                Catégorie
              </label>
              <select
                id="tpl-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as TemplateCategory)}
                className="w-full h-11 px-2.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white focus:outline-none focus:border-[#F2C94C]"
              >
                {TEMPLATE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Variables */}
          <div>
            <span className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Variables dynamiques (clic pour insérer)
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EDITOR_VARIABLES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => insertVariable(v)}
                  className="px-2 py-1 rounded-lg bg-[#0B1320] border border-[#243656] text-[11px] font-mono text-[#F2C94C] hover:border-[#F2C94C]/60 transition-colors"
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* Content textarea */}
          <div>
            <label htmlFor="tpl-content" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Texte du message (emojis pris en charge) *
            </label>
            <textarea
              ref={textareaRef}
              id="tpl-content"
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Saisissez votre réponse rapide WhatsApp..."
              className="w-full p-3.5 rounded-xl bg-[#0B1320] border border-[#243656] text-sm text-white leading-relaxed focus:outline-none focus:border-[#F2C94C] resize-y"
            />
          </div>

          {/* Live preview */}
          <div className="p-3.5 rounded-xl bg-[#0B1320] border border-[#243656]/80">
            <p className="text-[11px] font-bold text-[#F2C94C] mb-1.5">
              Aperçu {previewSubscriber ? `(${previewSubscriber.fullName})` : 'instantané'}
            </p>
            <p className="text-xs text-[#E2E8F0] whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
              {previewText}
            </p>
          </div>

          {/* Images attached (Supabase Storage: accountzone-media) */}
          <div className="p-4 rounded-xl bg-[#0B1320] border border-[#243656] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-white">Images guides attachées ({images.length})</h3>
                <p className="text-[11px] text-[#94A3B8]">
                  Compressées automatiquement (max 1280px) · Stockées dans le Cloud
                </p>
              </div>
              <div className="flex items-center gap-2">
                {libraryImages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setLibraryOpen((v) => !v)}
                    className={`h-9 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      libraryOpen
                        ? 'bg-[#F2C94C]/15 border-[#F2C94C] text-[#F2C94C]'
                        : 'bg-[#131F33] border-[#243656] text-[#94A3B8] hover:text-white'
                    }`}
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Bibliothèque ({libraryImages.length})
                  </button>
                )}
              </div>
            </div>

            {/* Upload row */}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={imageLabelDraft}
                onChange={(e) => setImageLabelDraft(e.target.value)}
                placeholder="Libellé optionnel (ex : Guide TV Netflix)"
                className="flex-1 h-10 px-3 rounded-lg bg-[#131F33] border border-[#243656] text-xs text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C]"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  try {
                    if (!fileInputRef.current) {
                      onShowToast('Sélecteur de fichier indisponible sur cet appareil.', 'error');
                      return;
                    }
                    fileInputRef.current.click();
                  } catch {
                    onShowToast('Impossible d’ouvrir le sélecteur d’image.', 'error');
                  }
                }}
                className="h-10 px-3.5 rounded-lg bg-[#131F33] border border-[#F2C94C]/50 text-xs font-bold text-[#F2C94C] hover:bg-[#F2C94C]/10 flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60"
              >
                {uploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Envoi...
                  </>
                ) : (
                  <>
                    <ImagePlus className="w-3.5 h-3.5" />
                    + Ajouter une image
                  </>
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleUploadFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            {uploadError && (
              <p className="text-xs text-[#FCA5A5] bg-[#EF4444]/10 border border-[#EF4444]/35 rounded-lg px-3 py-2">
                {uploadError}
              </p>
            )}

            {/* Reusable library */}
            {libraryOpen && libraryImages.length > 0 && (
              <div className="p-3 rounded-xl bg-[#131F33] border border-[#243656] space-y-2">
                <p className="text-[11px] font-semibold text-[#94A3B8]">
                  Sélectionner une image déjà téléversée :
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto">
                  {libraryImages.map((libImg) => {
                    const alreadyLinked = attachedPaths.has(libImg.path || libImg.url);
                    return (
                      <button
                        key={libImg.path || libImg.url}
                        type="button"
                        onClick={() => handleAttachFromLibrary(libImg)}
                        className={`group relative rounded-lg overflow-hidden border text-left transition-all ${
                          alreadyLinked
                            ? 'border-[#22C55E] opacity-70'
                            : 'border-[#243656] hover:border-[#F2C94C]'
                        }`}
                      >
                        <img
                          src={libImg.url}
                          alt={libImg.label}
                          className="w-full h-16 object-cover bg-[#0B1320]"
                        />
                        {alreadyLinked && (
                          <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#22C55E] text-[#0B1320] flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                        <span className="block px-1.5 py-1 text-[10px] text-white truncate bg-[#0B1320]">
                          {libImg.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Attached images list */}
            {images.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className="flex items-center gap-2.5 p-2 rounded-xl bg-[#131F33] border border-[#243656]"
                  >
                    <img
                      src={img.url}
                      alt={img.label}
                      className="w-14 h-14 rounded-lg object-cover bg-[#0B1320] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <input
                        type="text"
                        value={img.label}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((item) =>
                              item.id === img.id ? { ...item, label: e.target.value } : item
                            )
                          )
                        }
                        aria-label="Libellé de l’image"
                        className="w-full h-8 px-2 rounded-md bg-[#0B1320] border border-[#243656] text-xs text-white focus:outline-none focus:border-[#F2C94C]"
                      />
                      <p className="text-[10px] text-[#94A3B8] mt-1 truncate">
                        Libellé affiché sur la carte
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveImage(img)}
                      aria-label={`Supprimer l’image ${img.label}`}
                      className="w-8 h-8 rounded-lg bg-[#0B1320] border border-[#243656] text-[#94A3B8] hover:text-[#EF4444] hover:border-[#EF4444]/40 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#94A3B8]">
                {recommendedImage
                  ? `Image conseillée : ${recommendedImage}`
                  : 'Aucune image attachée à ce modèle.'}
              </p>
            )}

            <div className="pt-1">
              <label
                htmlFor="tpl-recommended"
                className="block text-[11px] font-medium text-[#94A3B8] mb-1"
              >
                Indication d’image conseillée (optionnel)
              </label>
              <input
                id="tpl-recommended"
                type="text"
                value={recommendedImage}
                onChange={(e) => setRecommendedImage(e.target.value)}
                placeholder="Ex : Affiche tarifs, Guide TV Netflix..."
                className="w-full h-9 px-3 rounded-lg bg-[#131F33] border border-[#243656] text-xs text-white placeholder-[#94A3B8]/50 focus:outline-none focus:border-[#F2C94C]"
              />
            </div>
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#243656]">
            {!isNew && !editing?.isCustom && onRequestRestoreDefaults ? (
              <button
                type="button"
                onClick={onRequestRestoreDefaults}
                className="h-10 px-3 rounded-xl bg-[#0B1320] border border-[#243656] text-xs font-semibold text-[#94A3B8] hover:text-white flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurer les modèles par défaut
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onClose}
                className="h-11 px-4 rounded-xl bg-[#0B1320] border border-[#243656] text-sm font-semibold text-[#94A3B8] hover:text-white"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={uploading}
                className="h-11 px-5 rounded-xl az-gold-gradient text-sm font-bold text-[#0B1320] flex items-center gap-2 hover:opacity-95 disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                {isNew ? 'Créer le modèle' : 'Enregistrer'}
              </button>
            </div>
          </div>
        </form>
      </div>

      <ConfirmModal
        isOpen={Boolean(confirmRemoveImage)}
        title="Supprimer cette image ?"
        message={
          confirmRemoveImage ? (
            <>
              Voulez-vous vraiment retirer l’image{' '}
              <strong className="text-white">{confirmRemoveImage.label}</strong> ?
              {!isImageSharedAcrossTemplates(
                allTemplates,
                confirmRemoveImage.path,
                editing?.key
              ) && ' Elle sera aussi supprimée du stockage Cloud.'}
            </>
          ) : null
        }
        cancelLabel="Annuler"
        confirmLabel={removingImage ? 'Suppression...' : 'Oui, supprimer'}
        onCancel={() => setConfirmRemoveImage(null)}
        onConfirm={handleConfirmDeleteImage}
      />
    </div>
  );
};
