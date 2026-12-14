import { loadImage } from '../../app/images';
import { upperTr } from '../../lib/text';
import type { MemeCaption, MemeImage } from './logic';

/** The classic meme look: a condensed heavy face, white with a black outline. Anton stands in for Impact. */
export const MEME_FONT = "'Anton', Impact, 'Haettenschweiler', 'Arial Narrow Bold', sans-serif";
export const MEME_WIDTH = 800;
const MAX_LINES = 3;
const MIN_FONT = 26;

/** Break a caption into lines no wider than `maxWidth`, by words; an overlong word stays whole. */
export function wrapLines(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ').filter((w) => w !== '')) {
    const candidate = line === '' ? word : `${line} ${word}`;
    if (line !== '' && measure(candidate) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** The canvas height for a picture: its own shape, kept between a wide strip and a tall poster. */
export function memeHeight(naturalWidth: number, naturalHeight: number): number {
  const ratio = naturalWidth > 0 ? naturalHeight / naturalWidth : 0.75;
  return Math.round(MEME_WIDTH * Math.min(1.25, Math.max(0.5, ratio)));
}

function drawCaption(ctx: CanvasRenderingContext2D, raw: string, where: 'top' | 'bottom', width: number, height: number): void {
  const text = upperTr(raw.trim());
  if (text === '') return;
  const maxWidth = width * 0.92;
  const fit = (size: number): string[] => {
    ctx.font = `${size}px ${MEME_FONT}`;
    return wrapLines(text, maxWidth, (s) => ctx.measureText(s).width);
  };
  const fits = (lines: string[]): boolean => lines.length <= MAX_LINES && lines.every((l) => ctx.measureText(l).width <= maxWidth);
  let size = Math.round(height * 0.12);
  let lines = fit(size);
  while (!fits(lines) && size > MIN_FONT) {
    size = Math.max(MIN_FONT, Math.round(size * 0.9));
    lines = fit(size);
  }

  const lineHeight = size * 1.12;
  const pad = height * 0.035;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;
  ctx.lineWidth = Math.max(4, size / 6);
  ctx.strokeStyle = '#000000';
  ctx.fillStyle = '#ffffff';
  const startY = where === 'top' ? pad : height - pad - lines.length * lineHeight;
  for (const [i, line] of lines.entries()) {
    const y = startY + i * lineHeight;
    ctx.strokeText(line, width / 2, y, maxWidth);
    ctx.fillText(line, width / 2, y, maxWidth);
  }
}

/** Paint picture + captions onto `canvas` (which is resized to fit the picture). */
export function paintMeme(canvas: HTMLCanvasElement, picture: HTMLImageElement, caption: MemeCaption): void {
  const width = MEME_WIDTH;
  const height = memeHeight(picture.naturalWidth, picture.naturalHeight);
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Cover: fill the canvas, cropping the picture evenly where its shape differs.
  const scale = Math.max(width / Math.max(1, picture.naturalWidth), height / Math.max(1, picture.naturalHeight));
  const w = picture.naturalWidth * scale;
  const h = picture.naturalHeight * scale;
  ctx.fillStyle = '#0f1f10';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(picture, (width - w) / 2, (height - h) / 2, w, h);
  drawCaption(ctx, caption.top, 'top', width, height);
  drawCaption(ctx, caption.bottom, 'bottom', width, height);
}

/** Resolves once the caption face is usable on a canvas (or right away where fonts cannot be awaited). */
export async function memeFontReady(text: string): Promise<void> {
  try {
    await document.fonts.load(`48px 'Anton'`, upperTr(text) || 'A');
  } catch {
    // The fallback faces in MEME_FONT still draw.
  }
}

/** Render a meme off screen and hand it to the browser as a PNG download. */
export async function downloadMeme(image: MemeImage, caption: MemeCaption, fileName: string): Promise<void> {
  const [picture] = await Promise.all([loadImage(image.url), memeFontReady(`${caption.top} ${caption.bottom}`)]);
  const canvas = document.createElement('canvas');
  paintMeme(canvas, picture, caption);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('meme could not be exported');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
