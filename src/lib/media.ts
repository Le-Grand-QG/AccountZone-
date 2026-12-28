import type { MessageTemplate, TemplateImage } from '../types';
import { supabase } from './supabase';
import { uid } from '../utils/logic';

export const MEDIA_BUCKET = 'accountzone-media';

export function sanitizeFileName(name: string): string {
  const withoutExt = name.replace(/\.[^.]+$/, '');
  const clean = withoutExt
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return clean || 'guide';
}

export function buildStoragePath(userId: string, originalFileName: string, extension = 'jpg'): string {
  const safeBase = sanitizeFileName(originalFileName);
  const safeExt = extension.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
  return `${userId}/${Date.now()}_${safeBase}.${safeExt}`;
}

export function listLibraryImages(templates: MessageTemplate[]): TemplateImage[] {
  const list = Array.isArray(templates) ? templates : [];
  const seen = new Set<string>();
  const result: TemplateImage[] = [];
  for (const tpl of list) {
    if (!tpl || !Array.isArray(tpl.images)) continue;
    for (const img of tpl.images) {
      if (!img || typeof img !== 'object') continue;
      const key = img.path || img.url;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      result.push({
        id: img.id || uid('img'),
        label: typeof img.label === 'string' ? img.label : 'Image guide',
        url: typeof img.url === 'string' ? img.url : '',
        path: typeof img.path === 'string' ? img.path : '',
      });
    }
  }
  return result;
}

export function isImageSharedAcrossTemplates(
  templates: MessageTemplate[],
  path: string,
  excludeTemplateKey?: string
): boolean {
  if (!path || !Array.isArray(templates)) return false;
  return templates.some(
    (tpl) =>
      Boolean(tpl) &&
      tpl.key !== excludeTemplateKey &&
      Array.isArray(tpl.images) &&
      tpl.images.some((img) => img?.path === path)
  );
}

async function loadImageElement(file: Blob): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement
    }
  }

  const objectUrl = URL.createObjectURL(file);
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Image illisible'));
    img.src = objectUrl;
  });

  return {
    source: img,
    width: img.naturalWidth || img.width,
    height: img.naturalHeight || img.height,
    cleanup: () => URL.revokeObjectURL(objectUrl),
  };
}

/**
 * Compresses an image client-side via <canvas> (max width 1280px, quality 0.82)
 * using WebP when supported or JPEG otherwise, preserving guide text sharpness.
 */
export async function compressImageClient(
  file: File,
  maxWidth = 1280,
  quality = 0.82
): Promise<{ blob: Blob; contentType: string; extension: string }> {
  const { source, width, height, cleanup } = await loadImageElement(file);
  try {
    const scale = width > maxWidth ? maxWidth / width : 1;
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Impossible de compresser cette image sur cet appareil.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, targetW, targetH);

    // Prefer WebP when canvas supports encoding it, else JPEG
    const tryMime = 'image/webp';
    const webpBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, tryMime, quality)
    );
    if (webpBlob && webpBlob.type === 'image/webp') {
      return { blob: webpBlob, contentType: 'image/webp', extension: 'webp' };
    }

    const jpegBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    );
    if (!jpegBlob) {
      throw new Error('Échec de la compression de l’image.');
    }
    return { blob: jpegBlob, contentType: 'image/jpeg', extension: 'jpg' };
  } finally {
    cleanup();
  }
}

export async function uploadTemplateImage(
  userId: string,
  file: File,
  label?: string
): Promise<TemplateImage> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Veuillez sélectionner un fichier image valide (JPG, PNG, WebP).');
  }

  const { blob, contentType, extension } = await compressImageClient(file, 1280, 0.82);
  const path = buildStoragePath(userId, file.name, extension);

  const { error: uploadError } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, blob, {
      contentType,
      upsert: false,
      cacheControl: '31536000',
    });

  if (uploadError) {
    throw new Error(
      uploadError.message?.toLowerCase().includes('bucket')
        ? `Le bucket Supabase « ${MEDIA_BUCKET} » est introuvable ou inaccessible.`
        : `Échec de l’envoi de l’image : ${uploadError.message || 'erreur réseau'}`
    );
  }

  const { data: urlData } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  const defaultLabel = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

  return {
    id: uid('img'),
    label: (label?.trim() || defaultLabel || 'Image guide').slice(0, 60),
    url: urlData.publicUrl,
    path,
  };
}

export async function deleteTemplateImageFromStorage(path: string): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove([path]);
  if (error) {
    throw new Error(`Suppression du fichier impossible : ${error.message}`);
  }
}

export async function fetchImageBlob(url: string): Promise<Blob> {
  const response = await fetch(url, { mode: 'cors' });
  if (!response.ok) {
    throw new Error('Impossible de charger cette image depuis le Cloud.');
  }
  return response.blob();
}

export async function convertBlobToPng(blob: Blob): Promise<Blob> {
  if (blob.type === 'image/png') return blob;
  const { source, width, height, cleanup } = await loadImageElement(blob);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Conversion PNG impossible.');
    ctx.drawImage(source, 0, 0);
    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    );
    if (!pngBlob) throw new Error('Conversion PNG impossible.');
    return pngBlob;
  } finally {
    cleanup();
  }
}

export async function copyImageToClipboard(image: TemplateImage): Promise<void> {
  if (
    typeof ClipboardItem === 'undefined' ||
    typeof navigator === 'undefined' ||
    !navigator.clipboard?.write
  ) {
    throw new Error('La copie d’image directe n’est pas supportée sur ce navigateur.');
  }
  if (!image?.url) {
    throw new Error('Lien de l’image indisponible.');
  }
  try {
    const blob = await fetchImageBlob(image.url);
    const pngBlob = await convertBlobToPng(blob);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
  } catch (err) {
    throw new Error(
      err instanceof Error && err.message
        ? err.message
        : 'Le navigateur a bloqué la copie de l’image.'
    );
  }
}

export async function downloadTemplateImage(image: TemplateImage): Promise<void> {
  if (!image?.url) {
    throw new Error('Lien de l’image indisponible.');
  }
  const blob = await fetchImageBlob(image.url);
  const ext = blob.type.includes('webp') ? 'webp' : blob.type.includes('png') ? 'png' : 'jpg';
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = `${sanitizeFileName(image.label || 'guide')}.${ext}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export async function shareTemplateWithImage(
  image: TemplateImage,
  text: string
): Promise<'shared' | 'unsupported' | 'cancelled'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  try {
    const blob = await fetchImageBlob(image.url);
    const ext = blob.type.includes('webp') ? 'webp' : blob.type.includes('png') ? 'png' : 'jpg';
    const file = new File([blob], `${sanitizeFileName(image.label || 'guide')}.${ext}`, {
      type: blob.type || 'image/jpeg',
    });

    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
      return 'unsupported';
    }

    await navigator.share({
      files: [file],
      text,
    });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}

export async function shareTemplateTextOnly(
  text: string
): Promise<'shared' | 'unsupported' | 'cancelled'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  try {
    await navigator.share({ text });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
