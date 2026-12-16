import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Minus, Plus, ShieldCheck, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product } from '../types/store';
import { MetroCardPreview } from '../components/MetroCardPreview';
import { ProductCard } from '../components/ProductCard';
import { SkinArtworkMedia } from '../components/SkinArtworkMedia';
import { DualSkinStack } from '../components/DualSkinStack';
import { formatInr } from '../utils/commerce';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addToCart, settings } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeMedia, setActiveMedia] = useState<'photo' | 'preview'>('photo');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front');
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetch(`/api/products/${encodeURIComponent(slug || '')}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('Skin not found.');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setProduct(data.product);
        setRelated(data.related || []);
        setSelectedVariant(data.product.variants?.[0] || 'Matte Vinyl (Full Cover)');
        setActiveImageIdx(0);
        setActiveMedia('photo');
        setQuantity(1);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load product.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 aspect-[4/3] rounded-2xl bg-[#FFF5F7]/70 animate-pulse border border-[#670626]/15" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-8 rounded-lg bg-[#FFF5F7]/70 w-2/3 animate-pulse" />
            <div className="h-6 rounded-lg bg-[#FFF5F7]/70 w-1/3 animate-pulse" />
            <div className="h-28 rounded-2xl bg-[#FFF5F7]/70 w-full animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#670626]">Product Not Found</h1>
        <p className="text-sm text-[#4E0A20] mt-2">{error}</p>
        <Link
          to="/shop"
          className="mt-6 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Metro Skins
        </Link>
      </div>
    );
  }

  const outOfStock = product.inventory <= 0;
  const frontImage = product.images[0] || '';
  const backImage =
    product.images[1] && product.images[1] !== frontImage
      ? product.images[1]
      : product.backPreviewImage && product.backPreviewImage !== frontImage
        ? product.backPreviewImage
        : '';
  const galleryImages = [
    ...product.images,
    ...(product.backPreviewImage && !product.images.includes(product.backPreviewImage)
      ? [product.backPreviewImage]
      : []),
  ];
  const hasDualPair = Boolean(frontImage && backImage);

  const handleAddToCart = () => {
    if (outOfStock) return;
    addToCart(product, selectedVariant, quantity, true);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1500);
  };

  const handleBuyNow = () => {
    if (outOfStock) return;
    addToCart(product, selectedVariant, quantity, false);
    navigate('/checkout');
  };

  const isHalfChip = selectedVariant.toLowerCase().includes('half');

  return (
    <div className="pb-20 md:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="mb-6">
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#670626] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Metro Skins</span>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Gallery & Interactive Front/Back Card Preview */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between border-b border-[#670626]/15 pb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveMedia('photo')}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    activeMedia === 'photo'
                      ? 'bg-[#670626] text-[#FFF5F7]'
                      : 'bg-[#FFF5F7] border border-[#670626]/20 text-[#670626] hover:border-[#670626]'
                  }`}
                >
                  {hasDualPair ? 'Both Skins (Front + Back)' : 'Studio Photos'}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveMedia('preview')}
                  className={`px-4 py-1.5 rounded-full text-xs font-medium cursor-pointer transition-colors ${
                    activeMedia === 'preview'
                      ? 'bg-[#670626] text-[#FFF5F7]'
                      : 'bg-[#FFF5F7] border border-[#670626]/20 text-[#670626] hover:border-[#670626]'
                  }`}
                >
                  Card Fit Preview
                </button>
              </div>
              {activeMedia === 'preview' && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewSide('front')}
                    className={`px-3 py-1 rounded-full text-xs cursor-pointer font-medium ${
                      previewSide === 'front'
                        ? 'bg-[#670626] text-[#FFBDC5]'
                        : 'bg-[#FFF5F7] border border-[#670626]/25 text-[#670626]'
                    }`}
                  >
                    Front Skin
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSide('back')}
                    className={`px-3 py-1 rounded-full text-xs cursor-pointer font-medium ${
                      previewSide === 'back'
                        ? 'bg-[#670626] text-[#FFBDC5]'
                        : 'bg-[#FFF5F7] border border-[#670626]/25 text-[#670626]'
                    }`}
                  >
                    Back Skin
                  </button>
                </div>
              )}
            </div>

            {activeMedia === 'photo' ? (
              <div className="space-y-3">
                <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-2.5">
                  <div className="aspect-[4/3] rounded-xl bg-[#FFDDE2]/45 overflow-hidden">
                    {hasDualPair && activeImageIdx === 0 ? (
                      <DualSkinStack
                        frontSrc={frontImage}
                        backSrc={backImage}
                        alt={product.name}
                        title={product.name}
                        subtitle={product.subtitle}
                        accentColor={product.cardAccentColor}
                        hoverFan={false}
                      />
                    ) : (
                      <SkinArtworkMedia
                        src={galleryImages[activeImageIdx] || galleryImages[0] || ''}
                        alt={`${product.name} view ${activeImageIdx + 1}`}
                        title={product.name}
                        subtitle={product.subtitle}
                        accentColor={product.cardAccentColor}
                        halfChip={isHalfChip}
                      />
                    )}
                  </div>
                </div>
                {galleryImages.length > 1 && (
                  <div className="grid grid-cols-4 gap-3">
                    {galleryImages.map((img, idx) => (
                      <button
                        key={`${img}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        className={`flex flex-col gap-1 text-left rounded-xl overflow-hidden border cursor-pointer bg-[#FFF5F7] p-1 ${
                          activeImageIdx === idx
                            ? 'border-[#670626] ring-1 ring-[#670626]'
                            : 'border-[#670626]/20 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="w-full aspect-[4/3] rounded-lg overflow-hidden">
                          <SkinArtworkMedia
                            src={img}
                            alt={`${product.name} ${idx === 0 ? 'Front Skin' : idx === 1 ? 'Back Skin' : `view ${idx + 1}`}`}
                            compact
                          />
                        </div>
                        <span className="px-1 text-[11px] font-medium text-[#670626] truncate">
                          {idx === 0 ? (hasDualPair ? 'Pair + Front' : 'Front Skin') : idx === 1 ? 'Back Skin' : `View ${idx + 1}`}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-10">
                <MetroCardPreview
                  name={product.name}
                  accentColor={product.cardAccentColor}
                  imageUrl={frontImage}
                  backImageUrl={backImage}
                  side={previewSide}
                  halfChip={isHalfChip}
                />
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-8 space-y-6 text-[#670626]">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#7A1F3C] font-medium">
                <span className="capitalize">{product.categorySlug} Series</span>
                <span aria-hidden="true">·</span>
                <span>2 Skins Included (Front + Back)</span>
                <span aria-hidden="true">·</span>
                <span>{outOfStock ? 'Out of Stock' : `${product.inventory} Packs Ready`}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight mt-2 text-[#670626]">
                {product.name}
              </h1>
              <p className="text-sm text-[#4E0A20] mt-1">{product.subtitle}</p>

              <div className="mt-4 flex items-baseline gap-3">
                <span className="font-mono-tabular text-2xl font-bold text-[#670626]">
                  {formatInr(product.priceInr)}
                </span>
                {product.originalPriceInr && product.originalPriceInr > product.priceInr && (
                  <span className="font-mono-tabular text-sm text-[#7A1F3C]/75 line-through">
                    {formatInr(product.originalPriceInr)}
                  </span>
                )}
                <span className="text-xs text-[#7A1F3C]">Set of 2 (Front + Back) · Inclusive of taxes</span>
              </div>
            </div>

            <p className="text-sm text-[#4E0A20] leading-relaxed border-t border-[#670626]/15 pt-5">
              {product.description}
            </p>

            {/* Variant Selector */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#670626]">
                Cut & Finish Variant
              </label>
              <div className="grid grid-cols-1 gap-2">
                {product.variants.map((variant) => (
                  <button
                    key={variant}
                    type="button"
                    onClick={() => setSelectedVariant(variant)}
                    className={`px-4 py-2.5 rounded-xl text-left text-sm border transition-colors cursor-pointer flex items-center justify-between ${
                      selectedVariant === variant
                        ? 'border-[#670626] bg-[#670626] text-[#FFF5F7]'
                        : 'border-[#670626]/25 bg-white text-[#670626] hover:border-[#670626]'
                    }`}
                  >
                    <span>{variant}</span>
                    {selectedVariant === variant && <Check className="w-4 h-4" aria-hidden="true" />}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity & Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center bg-white border border-[#670626]/25 rounded-full h-11 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="px-3.5 h-full text-[#670626] hover:bg-[#FFBDC5]/30 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <span className="px-3 font-mono-tabular text-sm font-medium">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(Math.max(1, product.inventory), q + 1))
                    }
                    aria-label="Increase quantity"
                    className="px-3.5 h-full text-[#670626] hover:bg-[#FFBDC5]/30 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleAddToCart}
                  className="flex-1 h-11 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] disabled:bg-[#FFDDE2]/60 disabled:text-[#7A1F3C] transition-colors cursor-pointer"
                >
                  {outOfStock
                    ? 'Sold Out'
                    : addedFeedback
                      ? 'Added to Bag'
                      : 'Add to Bag'}
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={handleBuyNow}
                className="w-full h-11 rounded-full bg-white border border-[#670626] text-[#670626] text-sm font-semibold hover:bg-[#FFBDC5]/35 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Buy Now with UPI
              </button>
            </div>

            {/* Shipping & Application Notes */}
            <div className="border-t border-[#670626]/15 pt-5 space-y-3 text-xs text-[#4E0A20]">
              <div className="flex items-start gap-2.5">
                <Truck className="w-4 h-4 text-[#670626] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Free shipping on orders above {formatInr(settings?.freeShippingThresholdInr ?? 399)}. Dispatches within 24–48 hours from New Delhi.
                </span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#670626] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Bubble-free air-release vinyl. Compatible with DMRC, NCMC, and standard smart cards.{' '}
                  <Link to="/how-to-apply" className="underline font-semibold text-[#670626]">
                    Read application guide
                  </Link>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Related Skins */}
        {related.length > 0 && (
          <section className="mt-20 border-t border-[#670626]/15 pt-14">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#670626] mb-6">
              More From This Series
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {related.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Mobile Sticky Add to Cart Bar (56px / <= 15% cap combined with 56px header) */}
      <div className="fixed bottom-0 inset-x-0 z-30 md:hidden h-14 bg-[#FFF5F7]/95 backdrop-blur-md border-t border-[#670626]/20 px-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#670626] truncate">{product.name}</p>
          <p className="font-mono-tabular text-xs text-[#7A1F3C]">
            {formatInr(product.priceInr)}
          </p>
        </div>
        <button
          type="button"
          disabled={outOfStock}
          onClick={handleAddToCart}
          className="px-5 py-2 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#4B041B]"
        >
          {outOfStock ? 'Sold Out' : addedFeedback ? 'Added' : 'Add to Bag'}
        </button>
      </div>
    </div>
  );
}
