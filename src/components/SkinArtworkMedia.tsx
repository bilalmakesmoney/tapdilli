import { useState } from 'react';
import { isRawSkinArtworkUrl } from '../utils/commerce';

interface SkinArtworkMediaProps {
  src: string;
  alt: string;
  title?: string;
  subtitle?: string;
  accentColor?: string;
  halfChip?: boolean;
  compact?: boolean;
  hoverZoom?: boolean;
}

export function SkinArtworkMedia({
  src,
  alt,
  title = 'TAPDILLI',
  subtitle = 'Metro Card Skin',
  accentColor = '#670626',
  halfChip = false,
  compact = false,
  hoverZoom = false,
}: SkinArtworkMediaProps) {
  const [erroredSrc, setErroredSrc] = useState<string | null>(null);
  const hasError = !src || erroredSrc === src;
  const isRawArtwork = !hasError && isRawSkinArtworkUrl(src);

  if (hasError) {
    return (
      <div
        className="w-full h-full flex flex-col justify-between p-5 text-[#FFF5F7]"
        style={{
          background: `linear-gradient(135deg, #1D060D 0%, ${accentColor} 100%)`,
        }}
      >
        <span className="text-[11px] uppercase tracking-[0.2em] text-[#FFBDC5]">
          TAPDILLI SKIN
        </span>
        <div>
          <p className="font-display text-lg font-semibold">{title}</p>
          <p className="text-xs text-[#FFF5F7]/80 mt-0.5">{subtitle}</p>
        </div>
      </div>
    );
  }

  if (isRawArtwork) {
    return (
      <div
        className={`w-full h-full bg-[#FFDDE2]/55 flex items-center justify-center ${
          compact ? 'p-1.5' : 'p-4 sm:p-5'
        }`}
      >
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setErroredSrc(src)}
          className={`w-auto h-auto max-w-full max-h-full object-contain border border-[#670626]/20 shadow-sm [image-rendering:-webkit-optimize-contrast] ${
            compact ? 'rounded-md' : 'rounded-xl'
          } ${hoverZoom ? 'transition-transform duration-300 group-hover:scale-[1.03]' : ''}`}
        />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setErroredSrc(src)}
      className={`w-full h-full object-cover [image-rendering:-webkit-optimize-contrast] ${
        hoverZoom ? 'transition-transform duration-300 group-hover:scale-[1.03]' : ''
      }`}
    />
  );
}
