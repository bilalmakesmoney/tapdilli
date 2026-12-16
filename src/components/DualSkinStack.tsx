import { useState } from 'react';

interface DualSkinStackProps {
  frontSrc: string;
  backSrc?: string | null;
  alt: string;
  title?: string;
  subtitle?: string;
  accentColor?: string;
  hoverFan?: boolean;
}

export function DualSkinStack({
  frontSrc,
  backSrc,
  alt,
  title = 'TAPDILLI',
  subtitle = 'Front + Back Metro Card Skins',
  accentColor = '#670626',
  hoverFan = true,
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
        <div className="w-[82%] aspect-[1.586/1] rounded-xl overflow-hidden border border-[#670626]/20 bg-[#1D060D] shadow-sm">
          <img
            src={frontSrc}
            alt={alt}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFrontError(true)}
            className={`w-full h-full object-cover ${
              hoverFan ? 'transition-transform duration-200 ease-out group-hover:scale-[1.03]' : ''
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
        className={`absolute top-[7%] right-[7%] w-[64%] aspect-[1.586/1] rounded-xl overflow-hidden border border-[#670626]/20 bg-[#1D060D] shadow-sm z-10 ${
          hoverFan
            ? 'transition-transform duration-200 ease-out rotate-[2deg] group-hover:translate-x-1.5 group-hover:-translate-y-1 group-hover:rotate-[3deg]'
            : 'rotate-[2deg]'
        }`}
      >
        <img
          src={cleanBack}
          alt={`${alt} — Back Skin`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setBackError(true)}
          className="w-full h-full object-cover"
        />
        <span className="absolute top-1.5 right-2 text-[9px] font-mono-tabular uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#1D060D]/75 text-[#FFF5F7]/90 backdrop-blur-[2px]">
          Back
        </span>
      </div>

      {/* Front Skin (Lower-Left, foreground) */}
      <div
        className={`absolute bottom-[7%] left-[7%] w-[64%] aspect-[1.586/1] rounded-xl overflow-hidden border border-[#670626]/25 bg-[#1D060D] shadow-md z-20 ${
          hoverFan
            ? 'transition-transform duration-200 ease-out -rotate-[1.5deg] group-hover:-translate-x-1.5 group-hover:translate-y-1 group-hover:-rotate-[2.5deg]'
            : '-rotate-[1.5deg]'
        }`}
      >
        <img
          src={frontSrc}
          alt={`${alt} — Front Skin`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFrontError(true)}
          className="w-full h-full object-cover"
        />
        <span className="absolute bottom-1.5 left-2 text-[9px] font-mono-tabular uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#1D060D]/75 text-[#FFF5F7]/90 backdrop-blur-[2px]">
          Front
        </span>
      </div>
    </div>
  );
}
