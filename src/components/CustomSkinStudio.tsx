import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  ArrowLeftRight,
  Check,
  ImagePlus,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CUSTOM_SKIN_PRICE_INR, formatInr } from '../utils/commerce';
import { DualSkinStack } from './DualSkinStack';

type SkinSlot = 'front' | 'back';
type PreviewMode = 'stack' | 'front' | 'back';

export function CustomSkinStudio() {
  const { addCustomSkinToCart } = useStore();
  const frontInputRef = useRef<HTMLInputElement | null>(null);
  const backInputRef = useRef<HTMLInputElement | null>(null);

  const [frontUrl, setFrontUrl] = useState<string>('');
  const [frontFileName, setFrontFileName] = useState<string>('');
  const [backUrl, setBackUrl] = useState<string>('');
  const [backFileName, setBackFileName] = useState<string>('');
  const [previewMode, setPreviewMode] = useState<PreviewMode>('front');

  const [customNote, setCustomNote] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [uploadingSlot, setUploadingSlot] = useState<SkinSlot | null>(null);
  const [dragSlot, setDragSlot] = useState<SkinSlot | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addedSuccess, setAddedSuccess] = useState(false);

  const processFile = async (file: File, slot: SkinSlot) => {
    setErrorMsg(null);
    setAddedSuccess(false);

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please upload a PNG, JPEG, or WebP image file.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setErrorMsg('Please choose an image smaller than 4 MB.');
      return;
    }

    setUploadingSlot(slot);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/custom-skin/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not upload your image.');
      }

      if (slot === 'front') {
        setFrontUrl(data.url);
        setFrontFileName(file.name);
        setPreviewMode(backUrl ? 'stack' : 'front');
      } else {
        setBackUrl(data.url);
        setBackFileName(file.name);
        setPreviewMode(frontUrl ? 'stack' : 'back');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploadingSlot(null);
      const ref = slot === 'front' ? frontInputRef.current : backInputRef.current;
      if (ref) {
        ref.value = '';
      }
    }
  };

  const handleFileChange = (slot: SkinSlot) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file, slot);
    }
  };

  const handleDrop = (slot: SkinSlot) => (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragSlot(null);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file, slot);
    }
  };

  const handleResetSlot = (slot: SkinSlot) => {
    setErrorMsg(null);
    setAddedSuccess(false);
    if (slot === 'front') {
      setFrontUrl('');
      setFrontFileName('');
      if (frontInputRef.current) frontInputRef.current.value = '';
      setPreviewMode(backUrl ? 'back' : 'front');
    } else {
      setBackUrl('');
      setBackFileName('');
      if (backInputRef.current) backInputRef.current.value = '';
      setPreviewMode('front');
    }
  };

  const handleSwapSkins = () => {
    if (!frontUrl || !backUrl) return;
    setFrontUrl(backUrl);
    setFrontFileName(backFileName);
    setBackUrl(frontUrl);
    setBackFileName(frontFileName);
    setAddedSuccess(false);
  };

  const handleAddCustomToBag = () => {
    setErrorMsg(null);
    if (!frontUrl) {
      setErrorMsg(
        backUrl
          ? 'Please also upload Skin 1 (Front Artwork) or move your design to Skin 1.'
          : 'Upload an image for Skin 1 (Front) first so we can print your custom metro card skin.',
      );
      return;
    }

    addCustomSkinToCart({
      imageUrl: frontUrl,
      backImageUrl: backUrl || undefined,
      variant: backUrl ? 'Matte Vinyl (Front + Back Pair)' : 'Matte Vinyl (Full Cover)',
      customNote,
      quantity,
      openDrawer: true,
    });
    setAddedSuccess(true);
  };

  const hasBoth = Boolean(frontUrl && backUrl);
  const activeSingleUrl =
    previewMode === 'back' && backUrl ? backUrl : frontUrl || backUrl;
  const activeSingleName =
    previewMode === 'back' && backUrl ? backFileName : frontFileName || backFileName;

  return (
    <section
      id="custom-skin-studio"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20"
    >
      <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left: Live ISO-7810 Metro Card Preview Stage */}
        <div className="lg:col-span-6 bg-[#FFDDE2]/55 border-b lg:border-b-0 lg:border-r border-[#670626]/15 p-6 sm:p-10 flex flex-col items-center justify-center gap-5">
          <div className="w-full max-w-md flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A1F3C]">
            <span className="uppercase tracking-[0.16em] font-semibold text-[#670626]">
              Live Card Preview
            </span>
            <div className="flex items-center gap-1.5">
              {(frontUrl || backUrl) && (
                <div className="inline-flex rounded-full bg-white/80 border border-[#670626]/20 p-0.5 text-[11px]">
                  {hasBoth && (
                    <button
                      type="button"
                      onClick={() => setPreviewMode('stack')}
                      className={`px-2.5 py-0.5 rounded-full font-medium cursor-pointer transition-colors ${
                        previewMode === 'stack'
                          ? 'bg-[#670626] text-[#FFF5F7]'
                          : 'text-[#670626] hover:bg-[#FFDDE2]/50'
                      }`}
                    >
                      Pair (2)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPreviewMode('front')}
                    className={`px-2.5 py-0.5 rounded-full font-medium cursor-pointer transition-colors ${
                      previewMode === 'front' || (!hasBoth && previewMode === 'stack')
                        ? 'bg-[#670626] text-[#FFF5F7]'
                        : 'text-[#670626] hover:bg-[#FFDDE2]/50'
                    }`}
                  >
                    Front
                  </button>
                  {backUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewMode('back')}
                      className={`px-2.5 py-0.5 rounded-full font-medium cursor-pointer transition-colors ${
                        previewMode === 'back'
                          ? 'bg-[#670626] text-[#FFF5F7]'
                          : 'text-[#670626] hover:bg-[#FFDDE2]/50'
                      }`}
                    >
                      Back
                    </button>
                  )}
                </div>
              )}
              <span className="font-mono-tabular">85.6 × 53.98 mm</span>
            </div>
          </div>

          {hasBoth && previewMode === 'stack' ? (
            <div
              data-testid="custom-card-preview"
              className="w-full max-w-md aspect-[4/3] rounded-2xl border border-[#670626]/25 overflow-hidden shadow-sm select-none"
            >
              <DualSkinStack
                frontSrc={frontUrl}
                backSrc={backUrl}
                alt="Custom Front and Back Metro Card Skins"
                hoverFan={false}
              />
            </div>
          ) : (
            <div
              data-testid="custom-card-preview"
              className="w-full max-w-md aspect-[1.586/1] rounded-xl border border-[#670626]/30 bg-[#1D060D] relative overflow-hidden shadow-sm select-none"
            >
              {activeSingleUrl ? (
                <img
                  src={activeSingleUrl}
                  alt={
                    activeSingleName
                      ? `Custom metro card skin preview: ${activeSingleName}`
                      : 'Custom metro card skin preview'
                  }
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#1D060D] text-[#FFF5F7]">
                  <div className="w-10 h-10 rounded-xl border border-[#FFBDC5]/45 flex items-center justify-center mb-3">
                    <ImagePlus className="w-5 h-5 text-[#FFBDC5]" aria-hidden="true" />
                  </div>
                  <p className="font-display text-lg font-semibold tracking-tight">
                    Your Artwork Here
                  </p>
                  <p className="text-xs text-[#FFF5F7]/75 mt-1 max-w-[260px]">
                    Upload one image or upload two custom designs for your Front &amp; Back metro card skins.
                  </p>
                </div>
              )}

              {/* Subtle matte vinyl sheen */}
              <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-black/10 via-transparent to-white/10" />
            </div>
          )}

          <div className="w-full max-w-md flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E0A20]">
            <span className="truncate max-w-[260px]">
              {hasBoth
                ? `Pair ready: ${frontFileName || 'Front'} + ${backFileName || 'Back'}`
                : activeSingleUrl
                  ? `Uploaded: ${activeSingleName || 'Custom artwork'}`
                  : 'Works with DMRC, NCMC & RuPay transit cards'}
            </span>
            <div className="flex items-center gap-3">
              {hasBoth && (
                <button
                  type="button"
                  onClick={handleSwapSkins}
                  className="inline-flex items-center gap-1 text-[#670626] hover:text-[#4B041B] underline cursor-pointer font-medium"
                >
                  <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                  <span>Swap Front/Back</span>
                </button>
              )}
              {(frontUrl || backUrl) && (
                <button
                  type="button"
                  onClick={() => {
                    handleResetSlot('front');
                    handleResetSlot('back');
                  }}
                  className="inline-flex items-center gap-1 text-[#670626] hover:text-[#4B041B] underline cursor-pointer font-medium"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Clear all</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Upload & Custom Configuration */}
        <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between space-y-5 text-[#670626]">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
              Custom Print Studio · 2-Skin Pack
            </p>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#670626] headline-balance">
                Put Your Own Images on a Metro Card
              </h2>
              <span className="font-mono-tabular text-xl font-bold text-[#670626] shrink-0">
                {formatInr(CUSTOM_SKIN_PRICE_INR)}
              </span>
            </div>
            <p className="text-sm text-[#4E0A20] leading-relaxed">
              Upload one design or customize both Front &amp; Back skins with two different images at the same {formatInr(CUSTOM_SKIN_PRICE_INR)} price. Printed on 0.18mm bubble-free matte vinyl.
            </p>
          </div>

          {/* Two Skin Upload Slots */}
          <div className="space-y-3">
            {/* Slot 1: Front Skin */}
            <div>
              <input
                ref={frontInputRef}
                id="custom-skin-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange('front')}
                className="sr-only"
              />
              <label
                htmlFor="custom-skin-file"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragSlot('front');
                }}
                onDragLeave={() => setDragSlot(null)}
                onDrop={handleDrop('front')}
                className={`flex items-center justify-between gap-3 border border-dashed rounded-xl p-3.5 cursor-pointer transition-colors ${
                  dragSlot === 'front'
                    ? 'border-[#670626] bg-[#FFBDC5]/40'
                    : frontUrl
                      ? 'border-[#670626] bg-[#FFDDE2]/35'
                      : 'border-[#670626]/35 hover:border-[#670626] bg-white/80'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-8 rounded-md bg-[#FFF5F7] border border-[#670626]/20 flex items-center justify-center shrink-0 overflow-hidden">
                    {frontUrl ? (
                      <img
                        src={frontUrl}
                        alt="Front custom skin thumbnail"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-4 h-4 text-[#670626]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#670626] truncate">
                      {uploadingSlot === 'front'
                        ? 'Uploading Skin 1 (Front)...'
                        : frontUrl
                          ? `Skin 1 (Front): ${frontFileName || 'Uploaded'}`
                          : 'Skin 1 · Front Artwork (Required)'}
                    </p>
                    <p className="text-[11px] text-[#7A1F3C]">
                      PNG, JPEG, or WebP · Max 4 MB
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {frontUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleResetSlot('front');
                      }}
                      className="text-[11px] underline text-[#7A1F3C] hover:text-[#670626] px-1 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                  <span className="px-3 py-1.5 rounded-full bg-[#FFF5F7] border border-[#670626]/30 text-xs font-medium text-[#670626] whitespace-nowrap">
                    {frontUrl ? 'Replace' : 'Browse'}
                  </span>
                </div>
              </label>
            </div>

            {/* Slot 2: Back Skin (Optional) */}
            <div>
              <input
                ref={backInputRef}
                id="custom-skin-back-file"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileChange('back')}
                className="sr-only"
              />
              <label
                htmlFor="custom-skin-back-file"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragSlot('back');
                }}
                onDragLeave={() => setDragSlot(null)}
                onDrop={handleDrop('back')}
                className={`flex items-center justify-between gap-3 border border-dashed rounded-xl p-3.5 cursor-pointer transition-colors ${
                  dragSlot === 'back'
                    ? 'border-[#670626] bg-[#FFBDC5]/40'
                    : backUrl
                      ? 'border-[#670626] bg-[#FFDDE2]/35'
                      : 'border-[#670626]/30 hover:border-[#670626] bg-white/65'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-8 rounded-md bg-[#FFF5F7] border border-[#670626]/20 flex items-center justify-center shrink-0 overflow-hidden">
                    {backUrl ? (
                      <img
                        src={backUrl}
                        alt="Back custom skin thumbnail"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-4 h-4 text-[#7A1F3C]" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#670626] truncate">
                      {uploadingSlot === 'back'
                        ? 'Uploading Skin 2 (Back)...'
                        : backUrl
                          ? `Skin 2 (Back): ${backFileName || 'Uploaded'}`
                          : 'Skin 2 · Back Artwork (Optional)'}
                    </p>
                    <p className="text-[11px] text-[#7A1F3C]">
                      Add a second design for the back side · Same {formatInr(CUSTOM_SKIN_PRICE_INR)} pack
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {backUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleResetSlot('back');
                      }}
                      className="text-[11px] underline text-[#7A1F3C] hover:text-[#670626] px-1 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                  <span className="px-3 py-1.5 rounded-full bg-[#FFF5F7] border border-[#670626]/30 text-xs font-medium text-[#670626] whitespace-nowrap">
                    {backUrl ? 'Replace' : 'Browse'}
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Optional Print Note */}
          <div>
            <label
              htmlFor="custom-skin-note"
              className="block text-xs font-semibold uppercase tracking-wider text-[#670626] mb-2"
            >
              Print Note (Optional)
            </label>
            <input
              id="custom-skin-note"
              type="text"
              maxLength={60}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="e.g. Keep subject centered on both skins"
              className="w-full bg-white border border-[#670626]/25 rounded-full px-4 py-2.5 text-xs text-[#670626] placeholder:text-[#7A1F3C]/70 focus:outline-none focus:border-[#670626]"
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs text-red-900"
            >
              {errorMsg}
            </div>
          )}

          {addedSuccess && !errorMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {backUrl
                  ? 'Custom Front + Back metro card skins added to your shopping bag.'
                  : 'Custom metro card skin added to your shopping bag.'}
              </span>
            </div>
          )}

          {/* Quantity + Add to Bag */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 pt-3 border-t border-[#670626]/15">
            <div className="inline-flex items-center bg-white border border-[#670626]/25 rounded-full overflow-hidden shrink-0">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease custom skin quantity"
                className="p-3 text-[#670626] hover:bg-[#FFBDC5]/30 cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="px-3 text-xs font-mono-tabular font-semibold">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase custom skin quantity"
                className="p-3 text-[#670626] hover:bg-[#FFBDC5]/30 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={uploadingSlot !== null}
              onClick={handleAddCustomToBag}
              className="flex-1 py-3.5 px-6 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>
                {backUrl ? 'Add 2 Custom Skins to Bag' : 'Add Custom Skin to Bag'} ·{' '}
                {formatInr(CUSTOM_SKIN_PRICE_INR * quantity)}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
