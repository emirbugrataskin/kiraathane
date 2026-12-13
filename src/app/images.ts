import { supabaseConfig } from '../net';

/*
 * Pictures players hand in (PLAN.md 4.9). They are shrunk in the browser first. With Supabase
 * the file goes to Storage and only its public link travels through the game; without it (tables
 * that live in one browser) the picture travels as a small data URL.
 */

export type ImageBucket = 'memes' | 'drawings';

/** Thrown with a message that can be shown to the player as it is. */
export class ImageError extends Error {}

interface Budget {
  maxSide: number;
  maxBytes: number;
}

/** A data URL sits inside game messages and the host's saved state, so it gets a tighter budget. */
const BUDGET: Record<'storage' | 'inline', Budget> = {
  storage: { maxSide: 800, maxBytes: 120_000 },
  inline: { maxSide: 640, maxBytes: 90_000 },
};

export const MAX_SOURCE_BYTES = 15_000_000;

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** The largest size that fits `maxSide` without enlarging. */
export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Re-encode a picture as WebP (JPEG where the browser cannot write WebP), small enough for the
 * budget: quality steps down first, then the picture itself gets smaller.
 */
export async function shrinkImage(file: Blob, budget: Budget = supabaseConfig ? BUDGET.storage : BUDGET.inline): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new ImageError('Bu bir görsel dosyası değil. JPG, PNG ya da WebP seç.');
  if (file.size > MAX_SOURCE_BYTES) throw new ImageError('Görsel çok büyük (en fazla 15 MB).');

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new ImageError('Görsel açılamadı. Başka bir dosya dene (JPG, PNG ya da WebP).');
  }

  try {
    let side = budget.maxSide;
    for (let attempt = 0; attempt < 4; attempt++, side = Math.round(side * 0.75)) {
      const { width, height } = fitWithin(bitmap.width, bitmap.height, side);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      // Transparent PNGs would turn black as JPEG; put them on white.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(bitmap, 0, 0, width, height);
      for (const quality of [0.82, 0.7, 0.55, 0.4]) {
        const webp = await toBlob(canvas, 'image/webp', quality);
        const blob = webp && webp.type === 'image/webp' ? webp : await toBlob(canvas, 'image/jpeg', quality);
        if (blob && blob.size <= budget.maxBytes) return blob;
      }
    }
  } finally {
    bitmap.close();
  }
  throw new ImageError('Görsel yeterince küçültülemedi. Daha sade bir görsel dene.');
}

function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('unreadable')));
    reader.onerror = () => reject(reader.error ?? new Error('unreadable'));
    reader.readAsDataURL(blob);
  });
}

function randomName(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Make an already shrunk picture reachable for everyone at the table and return its URL.
 * File names are random and unguessable; nobody can list the bucket (see supabase/storage.sql).
 */
export async function shareImage(blob: Blob, bucket: ImageBucket): Promise<string> {
  if (!supabaseConfig) {
    try {
      return await toDataUrl(blob);
    } catch {
      throw new ImageError('Görsel okunamadı. Yeniden dene.');
    }
  }

  const extension = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const path = `${new Date().toISOString().slice(0, 10)}/${randomName()}.${extension}`;
  let response: Response;
  try {
    response = await fetch(`${supabaseConfig.url}/storage/v1/object/${bucket}/${path}`, {
      method: 'POST',
      headers: { apikey: supabaseConfig.key, Authorization: `Bearer ${supabaseConfig.key}`, 'Content-Type': blob.type, 'x-upsert': 'false' },
      body: blob,
    });
  } catch {
    throw new ImageError('Görsel yüklenemedi: bağlantı kurulamadı. Yeniden dene.');
  }
  if (!response.ok) {
    // 400/404 here almost always means the bucket or its upload policy is missing.
    throw new ImageError(
      response.status === 413
        ? 'Görsel yüklenemedi: dosya çok büyük.'
        : 'Görsel yüklenemedi: bu sitenin görsel deposu kurulmamış olabilir (README: Supabase → Storage).',
    );
  }
  return `${supabaseConfig.url}/storage/v1/object/public/${bucket}/${path}`;
}

/** Where a game picture lives: a template under `public/content/`, or a full URL as it is. */
export function imageSrc(url: string): string {
  return /^(data:|https?:|blob:)/.test(url) ? url : `${import.meta.env.BASE_URL}content/${url}`;
}

/** Load a picture for drawing on a canvas (cross-origin ones in a way that keeps export possible). */
export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const src = imageSrc(url);
    if (/^https?:/.test(src) && !src.startsWith(window.location.origin)) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image failed to load: ${src.slice(0, 80)}`));
    img.src = src;
  });
}
