import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  Check,
  ImagePlus,
  Minus,
  Plus,
  RotateCcw,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { CUSTOM_SKIN_PRICE_INR, formatInr } from '../utils/commerce';

export function CustomSkinStudio() {
  const { addCustomSkinToCart } = useStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [uploadedUrl, setUploadedUrl] = useState<string>('');
  const [fileName, setFileName] = useState<string>('');
  const [customNote, setCustomNote] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [addedSuccess, setAddedSuccess] = useState(false);

  const processFile = async (file: File) => {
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

    setUploading(true);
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

      setUploadedUrl(data.url);
      setFileName(file.name);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleResetImage = () => {
    setUploadedUrl('');
    setFileName('');
    setErrorMsg(null);
    setAddedSuccess(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleAddCustomToBag = () => {
    setErrorMsg(null);
    if (!uploadedUrl) {
      setErrorMsg('Upload an image first so we can print your custom metro card skin.');
      return;
    }

    addCustomSkinToCart({
      imageUrl: uploadedUrl,
      variant: 'Matte Vinyl (Full Cover)',
      customNote,
      quantity,
      openDrawer: true,
    });
    setAddedSuccess(true);
  };

  return (
    <section
      id="custom-skin-studio"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 sm:pt-20"
    >
      <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        {/* Left: Live ISO-7810 Metro Card Preview Stage */}
        <div className="lg:col-span-6 bg-[#FFDDE2]/55 border-b lg:border-b-0 lg:border-r border-[#670626]/15 p-6 sm:p-10 flex flex-col items-center justify-center gap-6">
          <div className="w-full max-w-md flex items-center justify-between text-xs text-[#7A1F3C]">
            <span className="uppercase tracking-[0.16em] font-semibold text-[#670626]">
              Live Card Preview
            </span>
            <span className="font-mono-tabular">85.6 × 53.98 mm</span>
          </div>

          <div
            data-testid="custom-card-preview"
            className="w-full max-w-md aspect-[1.586/1] rounded-xl border border-[#670626]/30 bg-[#1D060D] relative overflow-hidden shadow-sm select-none"
          >
            {uploadedUrl ? (
              <img
                src={uploadedUrl}
                alt={fileName ? `Custom metro card skin preview: ${fileName}` : 'Custom metro card skin preview'}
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
                <p className="text-xs text-[#FFF5F7]/75 mt-1 max-w-[240px]">
                  Upload a photo, illustration, or graphic to preview how it fits your metro card.
                </p>
              </div>
            )}

            {/* Subtle matte vinyl sheen */}
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-tr from-black/10 via-transparent to-white/10" />
          </div>

          <div className="w-full max-w-md flex flex-wrap items-center justify-between gap-2 text-xs text-[#4E0A20]">
            <span>
              {uploadedUrl
                ? `Uploaded: ${fileName || 'Custom artwork'}`
                : 'Works with DMRC, NCMC & RuPay transit cards'}
            </span>
            {uploadedUrl && (
              <button
                type="button"
                onClick={handleResetImage}
                className="inline-flex items-center gap-1 text-[#670626] hover:text-[#4B041B] underline cursor-pointer font-medium"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Remove image</span>
              </button>
            )}
          </div>
        </div>

        {/* Right: Upload & Custom Configuration */}
        <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between space-y-6 text-[#670626]">
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
              Custom Print Studio
            </p>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#670626] headline-balance">
                Put Your Own Image on a Metro Card
              </h2>
              <span className="font-mono-tabular text-xl font-bold text-[#670626] shrink-0">
                {formatInr(CUSTOM_SKIN_PRICE_INR)}
              </span>
            </div>
            <p className="text-sm text-[#4E0A20] leading-relaxed">
              Upload any photo, artwork, or poster. We print it in high-definition on 0.18mm bubble-free matte vinyl and die-cut it for your card.
            </p>
          </div>

          {/* File Upload Input */}
          <div>
            <input
              ref={fileInputRef}
              id="custom-skin-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
            <label
              htmlFor="custom-skin-file"
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              className={`flex items-center justify-between gap-4 border border-dashed rounded-xl p-4 cursor-pointer transition-colors ${
                dragActive
                  ? 'border-[#670626] bg-[#FFBDC5]/40'
                  : uploadedUrl
                    ? 'border-[#670626] bg-[#FFDDE2]/35'
                    : 'border-[#670626]/35 hover:border-[#670626] bg-white/80'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[#FFF5F7] border border-[#670626]/20 flex items-center justify-center shrink-0">
                  <ImagePlus className="w-4 h-4 text-[#670626]" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#670626] truncate">
                    {uploading
                      ? 'Uploading artwork...'
                      : uploadedUrl
                        ? 'Upload a different image'
                        : 'Choose image from device'}
                  </p>
                  <p className="text-xs text-[#7A1F3C]">
                    PNG, JPEG, or WebP · Max 4 MB · Full image shown on card
                  </p>
                </div>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-[#FFF5F7] border border-[#670626]/30 text-xs font-medium text-[#670626] whitespace-nowrap shrink-0">
                {uploadedUrl ? 'Replace' : 'Browse'}
              </span>
            </label>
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
              placeholder="e.g. Keep subject centered"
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
              <span>Custom metro card skin added to your shopping bag.</span>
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
              disabled={uploading}
              onClick={handleAddCustomToBag}
              className="flex-1 py-3.5 px-6 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span>
                Add Custom Skin to Bag · {formatInr(CUSTOM_SKIN_PRICE_INR * quantity)}
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
