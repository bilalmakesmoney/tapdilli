import { isRawSkinArtworkUrl } from '../utils/commerce';

interface MetroCardPreviewProps {
  name: string;
  accentColor?: string;
  imageUrl?: string;
  backImageUrl?: string;
  side?: 'front' | 'back';
  halfChip?: boolean;
}

export function MetroCardPreview({
  name,
  accentColor = '#670626',
  imageUrl,
  backImageUrl,
  side = 'front',
  halfChip = true,
}: MetroCardPreviewProps) {
  const showUploadedArtFront = Boolean(imageUrl && isRawSkinArtworkUrl(imageUrl));
  const resolvedBackImage = backImageUrl && backImageUrl !== imageUrl ? backImageUrl : '';

  return (
    <div className="w-full aspect-[1.586/1] rounded-2xl border border-[#670626]/25 bg-[#1D060D] text-[#FFF5F7] p-5 sm:p-6 flex flex-col justify-between relative overflow-hidden select-none">
      {side === 'front' ? (
        showUploadedArtFront || imageUrl ? (
          <>
            <img
              src={imageUrl}
              alt={`${name} metro card front preview`}
              referrerPolicy="no-referrer"
              className={`absolute inset-0 w-full h-full ${
                showUploadedArtFront ? 'object-contain' : 'object-cover'
              }`}
            />
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-black/15 via-transparent to-white/10" />
            {halfChip && (
              <div
                aria-label="EMV chip cutout preview"
                className="absolute left-[11%] top-[38%] w-[14%] h-[21%] rounded-md border border-amber-300/90 bg-gradient-to-br from-amber-200/95 via-amber-300/90 to-amber-500/85 shadow-xs flex items-center justify-center pointer-events-none"
              >
                <div className="w-3/5 h-3/5 border border-amber-800/35 rounded-[2px]" />
              </div>
            )}
            <div className="relative mt-auto flex items-center justify-between pt-3">
              <span className="px-2.5 py-1 rounded-full bg-[#1D060D]/75 border border-[#FFF5F7]/20 text-[10px] uppercase tracking-[0.16em] text-[#FFBDC5]">
                Front Skin · {halfChip ? 'Half Chip' : 'Full Cover'}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-[#1D060D]/75 border border-[#FFF5F7]/20 text-[10px] font-mono-tabular text-[#FFF5F7]/90">
                0.18MM MATTE
              </span>
            </div>
          </>
        ) : (
          <>
            <div
              className="absolute inset-0 opacity-30 pointer-events-none"
              style={{
                backgroundImage: `radial-gradient(circle at 82% 20%, ${accentColor}, transparent 55%)`,
              }}
            />
            <div className="relative flex items-start justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-[#FFBDC5]/80">
                  TAPDILLI EDITION
                </p>
                <p className="font-display text-lg sm:text-xl font-semibold tracking-tight mt-0.5">
                  {name}
                </p>
              </div>
              <span className="text-[11px] font-mono-tabular text-[#FFBDC5]/80">
                0.18MM MATTE
              </span>
            </div>

            <div className="relative flex items-center justify-between my-auto">
              {halfChip ? (
                <div className="w-11 h-8 rounded-md border border-amber-300/70 bg-amber-200/20 flex items-center justify-center">
                  <div className="w-6 h-4 border border-amber-200/50 rounded-xs" />
                </div>
              ) : (
                <div className="text-[11px] uppercase tracking-widest text-[#FFBDC5]/85 border border-[#FFBDC5]/35 px-2 py-1 rounded">
                  Full Wrap Coverage
                </div>
              )}

              <div className="flex items-center gap-1.5 text-[#FFBDC5]/85">
                <span className="text-[11px] tracking-wider uppercase">NFC Ready</span>
              </div>
            </div>

            <div className="relative flex items-end justify-between border-t border-[#FFF5F7]/15 pt-3">
              <span className="text-xs text-[#FFF5F7]/75">
                DMRC · NCMC · RuPay Transit
              </span>
              <span
                className="w-8 h-2 rounded-xs"
                style={{ backgroundColor: accentColor }}
              />
            </div>
          </>
        )
      ) : resolvedBackImage ? (
        <>
          <img
            src={resolvedBackImage}
            alt={`${name} metro card back preview`}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-black/20 via-transparent to-white/10" />
          <div className="relative mt-auto flex items-center justify-between pt-3">
            <span className="px-2.5 py-1 rounded-full bg-[#1D060D]/75 border border-[#FFF5F7]/20 text-[10px] uppercase tracking-[0.16em] text-[#FFBDC5]">
              Back Skin · Included in Pack
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#1D060D]/75 border border-[#FFF5F7]/20 text-[10px] font-mono-tabular text-[#FFF5F7]/90">
              0.18MM MATTE
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="relative w-full h-9 bg-[#3A0918] -mx-6 px-6 flex items-center justify-between border-y border-[#FFBDC5]/25">
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#FFBDC5]/85">
              Magnetic Strip Cutout / Clean Alignment
            </span>
          </div>
          <div className="relative space-y-2 my-auto">
            <p className="text-xs uppercase tracking-widest text-[#FFBDC5]/80">
              Back & Edge Fit
            </p>
            <p className="text-sm text-[#FFF5F7]/90 leading-relaxed max-w-sm">
              Includes matching back skin precision-die-cut for standard ISO-7810 ID-1 cards (85.6 × 53.98 mm).
            </p>
          </div>
          <div className="relative flex items-center justify-between border-t border-[#FFF5F7]/15 pt-3 text-[11px] text-[#FFF5F7]/75">
            <span>Air-Release Acrylic Adhesive</span>
            <span>Zero Residue Removal</span>
          </div>
        </>
      )}
    </div>
  );
}
