import { useState } from 'react';

interface DualSkinStackProps {
  frontSrc: string;
  backSrc?: string | null;
  alt: string;
  title?: string;
  subtitle?: string;
  accentColor?: string;
  hoverFan?: boolean;
  showLabels?: boolean;
}

export function DualSkinStack({
  frontSrc,
  backSrc,
  alt,
  title = 'TAPDILLI',
  subtitle = 'Front + Back Metro Card Skins',
  accentColor = '#670626',
  hoverFan = true,
  showLabels = true,
}: DualSkinStackProps) {
  const [frontError, setFrontError] = useState(false);
  const [backError, setBackError] = useState(false);

  const hasFront = Boolean(frontSrc) && !frontError;
  const cleanBack = backSrc && backSrc !== frontSrc ? backSrc : '';
  const hasBack = Boolean(cleanBack) && !backError;

  if (!hasFront && !hasBack) {
    return (
      <div
        className="w-full h-full flex flex-col justify-between p-5 text-[#FFF5F7]"
        style={{
          background: `linear-gradient(135deg, #1D060D 0%, ${accentColor} 100%)`,
        }}
      >
        <span className="text-[11px] uppercase tracking-[0.2em] text-[#FFBDC5]">
          TAPDILLI · 2 SKINS
        </span>
        <div>
          <p className="font-display text-lg font-semibold">{title}</p>
          <p className="text-xs text-[#FFF5F7]/80 mt-0.5">{subtitle}</p>
        </div>
      </div>
    );
  }

  if (!hasBack) {
    return (
      <div className="w-full h-full bg-[#FFDDE2]/55 flex items-center justify-center p-5 sm:p-6">
        <div className="w-full max-w-[360px] aspect-[1.586/1] rounded-xl overflow-hidden border border-[#670626]/20 bg-[#1D060D] shadow-sm">
          <img
            src={frontSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFrontError(true)}
            className={`w-full h-full object-cover [image-rendering:-webkit-optimize-contrast] ${
              hoverFan ? 'transition-transform duration-200 ease-out group-hover:scale-[1.02]' : ''
            }`}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full bg-[#FFDDE2]/50 overflow-hidden select-none">
      {/* Back Skin (Upper-Right, behind) */}
      <div
        className={`absolute top-[6%] right-[6%] w-[64%] aspect-[1.586/1] rounded-xl overflow-hidden border border-[#670626]/25 bg-[#1D060D] shadow-sm z-10 ${
          hoverFan
            ? 'transition-transform duration-200 ease-out group-hover:translate-x-1 group-hover:-translate-y-1'
            : ''
        }`}
      >
        <img
          src={cleanBack}
          alt={`${alt} — Back Skin`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setBackError(true)}
          className="w-full h-full object-cover [image-rendering:-webkit-optimize-contrast]"
        />
        {showLabels && (
          <span className="absolute top-1.5 right-2 text-[9px] font-mono-tabular uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#1D060D]/80 text-[#FFF5F7]/95">
            Back
          </span>
        )}
      </div>

      {/* Front Skin (Lower-Left, foreground) */}
      <div
        className={`absolute bottom-[6%] left-[6%] w-[64%] aspect-[1.586/1] rounded-xl overflow-hidden border border-[#670626]/30 bg-[#1D060D] shadow-md z-20 ${
          hoverFan
            ? 'transition-transform duration-200 ease-out group-hover:-translate-x-1 group-hover:translate-y-1'
            : ''
        }`}
      >
        <img
          src={frontSrc}
          alt={`${alt} — Front Skin`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFrontError(true)}
          className="w-full h-full object-cover [image-rendering:-webkit-optimize-contrast]"
        />
        {showLabels && (
          <span className="absolute bottom-1.5 left-2 text-[9px] font-mono-tabular uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#1D060D]/80 text-[#FFF5F7]/95">
            Front
          </span>
        )}
      </div>
    </div>
  );
}
