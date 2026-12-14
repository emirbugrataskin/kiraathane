import { useEffect, useRef, useState } from 'react';
import { loadImage } from '../../app/images';
import type { MemeCaption, MemeImage } from './logic';
import { MEME_WIDTH, memeFontReady, memeHeight, paintMeme } from './meme';

/**
 * A meme: the picture with its two captions drawn on a canvas, exactly as it will be exported.
 * Screen readers get the picture's description and the captions as text.
 */
export function MemeCanvas({
  image,
  caption,
  className = '',
  maxHeight,
}: {
  image: MemeImage;
  caption: MemeCaption;
  className?: string;
  /** A CSS length. The meme then shrinks to fit under it, keeping its shape, and centres itself. */
  maxHeight?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [picture, setPicture] = useState<{ url: string; img: HTMLImageElement | null } | null>(null);
  const failed = picture?.url === image.url && picture.img === null;
  const img = picture?.url === image.url ? picture.img : null;

  useEffect(() => {
    let alive = true;
    loadImage(image.url).then(
      (loaded) => alive && setPicture({ url: image.url, img: loaded }),
      () => alive && setPicture({ url: image.url, img: null }),
    );
    return () => {
      alive = false;
    };
  }, [image.url]);

  const { top, bottom } = caption;
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !img) return;
    let alive = true;
    paintMeme(canvas, img, { top, bottom });
    // The first paint may have used a fallback face; paint again once Anton has arrived.
    void memeFontReady(`${top} ${bottom}`).then(() => {
      if (alive && ref.current) paintMeme(ref.current, img, { top, bottom });
    });
    return () => {
      alive = false;
    };
  }, [img, top, bottom]);

  const label = [image.alt, top && `Üst yazı: ${top}`, bottom && `Alt yazı: ${bottom}`].filter(Boolean).join('. ');
  if (failed) {
    return (
      <div role="img" aria-label={label} className={`flex aspect-[4/3] w-full items-center justify-center rounded-sm border border-[var(--line)] p-4 text-center text-small text-[var(--muted)] ${className}`}>
        Görsel yüklenemedi. {top} {bottom}
      </div>
    );
  }
  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={label}
      width={MEME_WIDTH}
      height={img ? memeHeight(img.naturalWidth, img.naturalHeight) : Math.round(MEME_WIDTH * 0.75)}
      style={maxHeight ? { maxHeight } : undefined}
      className={`block h-auto rounded-sm bg-[var(--line)] ${maxHeight ? 'mx-auto w-auto max-w-full' : 'w-full'} ${className}`}
    />
  );
}
