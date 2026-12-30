import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Instagram,
  Layers,
  Maximize2,
  ShieldCheck,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { CustomSkinStudio } from '../components/CustomSkinStudio';
import { SkinArtworkMedia } from '../components/SkinArtworkMedia';
import { DualSkinStack } from '../components/DualSkinStack';
import {
  formatInr,
  getLatestSkinPerCategory,
  getMostSoldShowcaseProducts,
  isDefaultAiAssetUrl,
} from '../utils/commerce';

export function HomePage() {
  const {
    settings,
    categories,
    products,
    soldCounts,
    faqs,
    reviews,
    loading,
    refreshStorefront,
  } = useStore();

  const [openFaqId, setOpenFaqId] = useState<number | null>(null);
  const reviewsTrackRef = useRef<HTMLDivElement | null>(null);
  const [activeReviewIndex, setActiveReviewIndex] = useState(0);
  const [cardsPerView, setCardsPerView] = useState(3);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);
  const [lightboxReview, setLightboxReview] = useState<(typeof reviews)[number] | null>(null);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [revName, setRevName] = useState('');
  const [revCity, setRevCity] = useState('New Delhi');
  const [revProduct, setRevProduct] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revImageUrl, setRevImageUrl] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revMessage, setRevMessage] = useState<string | null>(null);

  const imageReviews = reviews.filter((r) => Boolean(r.imageUrl));

  const syncCarouselMetrics = useCallback(() => {
    const track = reviewsTrackRef.current;
    if (!track) return;
    const width = window.innerWidth;
    const perView = width >= 1024 ? 3 : width >= 640 ? 2 : 1;
    setCardsPerView(perView);

    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    setCanScrollPrev(track.scrollLeft > 8);
    setCanScrollNext(track.scrollLeft < maxScroll - 8);

    const firstCard = track.querySelector<HTMLElement>('[data-review-card]');
    if (firstCard) {
      const stepWidth = firstCard.offsetWidth + 20; // gap-5 = 20px
      const idx = Math.round(track.scrollLeft / Math.max(1, stepWidth));
      setActiveReviewIndex(Math.min(Math.max(0, idx), Math.max(0, reviews.length - 1)));
    }
  }, [reviews.length]);

  useEffect(() => {
    syncCarouselMetrics();
    window.addEventListener('resize', syncCarouselMetrics);
    return () => window.removeEventListener('resize', syncCarouselMetrics);
  }, [syncCarouselMetrics]);

  const scrollCarouselByPage = (direction: -1 | 1) => {
    const track = reviewsTrackRef.current;
    if (!track) return;
    const firstCard = track.querySelector<HTMLElement>('[data-review-card]');
    const stepWidth = firstCard ? firstCard.offsetWidth + 20 : track.clientWidth;
    const delta = stepWidth * cardsPerView * direction;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);

    if (direction === 1 && track.scrollLeft >= maxScroll - 8) {
      track.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (direction === -1 && track.scrollLeft <= 8) {
      track.scrollTo({ left: maxScroll, behavior: 'smooth' });
    } else {
      track.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  const scrollCarouselToPage = (pageIdx: number) => {
    const track = reviewsTrackRef.current;
    if (!track) return;
    const firstCard = track.querySelector<HTMLElement>('[data-review-card]');
    const stepWidth = firstCard ? firstCard.offsetWidth + 20 : track.clientWidth;
    track.scrollTo({
      left: pageIdx * cardsPerView * stepWidth,
      behavior: 'smooth',
    });
  };

  useEffect(() => {
    if (!lightboxReview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxReview(null);
      } else if (e.key === 'ArrowRight' && imageReviews.length > 1) {
        const idx = imageReviews.findIndex((r) => r.id === lightboxReview.id);
        if (idx !== -1) {
          setLightboxReview(imageReviews[(idx + 1) % imageReviews.length]);
        }
      } else if (e.key === 'ArrowLeft' && imageReviews.length > 1) {
        const idx = imageReviews.findIndex((r) => r.id === lightboxReview.id);
        if (idx !== -1) {
          setLightboxReview(imageReviews[(idx - 1 + imageReviews.length) % imageReviews.length]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxReview, imageReviews]);

  // Keep the homepage showcases compact and consistent with the four-column layout.
  const trendingProducts = products.filter((p) => p.isTrending || p.isBestseller).slice(0, 4);
  const showcaseProducts = trendingProducts.length > 0 ? trendingProducts : products.slice(0, 4);
  const featuredCategories = getLatestSkinPerCategory(categories, products).slice(0, 4);
  const instagramShowcase = getMostSoldShowcaseProducts(products, soldCounts, 4);
  const generalFaqs = faqs.filter((f) => f.category !== 'application').slice(0, 8);

  const heroHeading = settings?.heroHeading || 'Your Metro Card. Your Style.';
  const heroSubheading =
    settings?.heroSubheading ||
    'Ultra-thin 3M-grade matte vinyl skins engineered for daily tap-and-go commuters. Zero signal interference, bubble-free application, clean removal.';
  const heroImageUrl =
    settings?.heroImageUrl || '/src/assets/images/hero_blush_oxblood_skins_1797073352904.jpg';
  const instagramUrl = settings?.instagramUrl || 'https://www.instagram.com/tapdillil';

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRevSubmitting(true);
    setRevMessage(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: revName,
          city: revCity,
          productName: revProduct,
          rating: revRating,
          comment: revComment,
          imageUrl: revImageUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRevMessage(data.error || 'Could not submit review.');
      } else {
        setRevName('');
        setRevComment('');
        setRevImageUrl('');
        setShowReviewForm(false);
        setRevMessage('Thank you. Your review has been published.');
        await refreshStorefront();
      }
    } catch {
      setRevMessage('Unable to submit review right now.');
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div>
      {/* 1. Framed Editorial Hero Section on #FFBDC5 Blush Canvas */}
      <section className="border-b border-[#670626]/15 bg-[#FFBDC5]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7A1F3C]">
              Delhi NCR · Custom Transit Skins
            </p>
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.55rem] font-semibold tracking-tight text-[#670626] leading-[1.06] mt-3 sm:mt-4 headline-balance">
              {heroHeading}
            </h1>
            <p className="text-sm sm:text-base text-[#4E0A20] leading-relaxed mt-4 sm:mt-5 max-w-md">
              {heroSubheading}
            </p>
            <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <Link
                to="/shop"
                className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/how-to-apply"
                className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#FFF5F7]/85 border border-[#670626]/30 text-[#670626] text-sm font-medium hover:border-[#670626] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap shrink-0"
              >
                How It Works
              </Link>
            </div>
            <div className="mt-4 sm:mt-5">
              <a
                href="#custom-skin-studio"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#670626] hover:underline"
              >
                <span>Or upload your own image onto a metro card</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
            <div className="mt-7 sm:mt-9 pt-5 sm:pt-6 border-t border-[#670626]/15 flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1.5 text-xs text-[#4E0A20] font-medium">
              <span className="whitespace-nowrap">0.18mm Matte Vinyl</span>
              <span aria-hidden="true" className="text-[#7A1F3C]">·</span>
              <span className="whitespace-nowrap">Zero Tap Interference</span>
              <span aria-hidden="true" className="text-[#7A1F3C]">·</span>
              <span className="whitespace-nowrap">UPI & Card Checkout</span>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-2.5 sm:p-3">
              <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#FFDDE2]/45">
                <img
                  src={heroImageUrl}
                  alt="TAPDILLI matte oxblood, cream, and blush metro card skins on stone"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Upload Your Own Image Studio */}
      <CustomSkinStudio />

      {/* 3. Featured Collections */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
              Curated Series
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#670626] mt-1">
              Featured Collections
            </h2>
          </div>
          <Link
            to="/shop"
            className="text-sm font-semibold text-[#670626] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>Browse all categories</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-[4/3] rounded-2xl bg-[#FFF5F7]/70 border border-[#670626]/15 animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-6 ${
              featuredCategories.length <= 2
                ? 'lg:grid-cols-2'
                : featuredCategories.length === 3
                  ? 'lg:grid-cols-3'
                  : 'lg:grid-cols-4'
            }`}
          >
            {featuredCategories.map(({ category, latestProduct }) => {
              const displayImage = latestProduct?.images?.[0]
                ? latestProduct.images[0]
                : !isDefaultAiAssetUrl(category.imageUrl)
                  ? category.imageUrl
                  : '';

              return (
                <Link
                  key={category.id}
                  to={`/shop?category=${encodeURIComponent(category.slug)}`}
                  className="group bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl flex flex-col overflow-hidden hover:-translate-y-0.5 hover:border-[#670626]/40 transition-all duration-200"
                >
                  <div className="p-2.5 pb-0">
                    <div className="aspect-[4/3] rounded-xl bg-[#FFDDE2]/45 overflow-hidden">
                      <SkinArtworkMedia
                        src={displayImage}
                        alt={latestProduct ? `${category.name} — ${latestProduct.name}` : category.name}
                        title={category.name}
                        subtitle={
                          latestProduct
                            ? `Latest: ${latestProduct.name}`
                            : category.description
                        }
                        accentColor={latestProduct?.cardAccentColor}
                        hoverZoom
                      />
                    </div>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="font-display text-base font-semibold text-[#670626]">
                        {category.name}
                      </h3>
                      <p className="text-xs text-[#4E0A20] mt-1 line-clamp-2">
                        {latestProduct
                          ? `Latest drop: ${latestProduct.name}`
                          : category.description}
                      </p>
                    </div>
                    <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#670626] group-hover:underline">
                      <span>Explore</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 4. Trending & Bestselling Skins */}
      <section className="bg-[#FFF5F7] border-y border-[#670626]/15 py-12 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
                Most Popular Drops
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#670626] mt-1">
                Trending Metro Skins
              </h2>
            </div>
            <Link
              to="/shop"
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full border border-[#670626]/30 bg-white text-xs font-semibold text-[#670626] hover:border-[#670626] hover:bg-[#FFBDC5]/25 transition-colors whitespace-nowrap shrink-0"
            >
              <span>View All Skins</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="aspect-[4/3] rounded-2xl bg-[#FFDDE2]/40 border border-[#670626]/15 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {showcaseProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. Why TAPDILLI? + How It Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-6 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
                Craft & Everyday Carry
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#670626] mt-1">
                Why TAPDILLI?
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 space-y-2.5">
                <Layers className="w-5 h-5 text-[#670626]" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-[#670626]">
                  Unique Designs
                </h3>
                <p className="text-sm text-[#4E0A20] leading-relaxed">
                  Original graphic editions inspired by Delhi transit signage, stepwell architecture, and tonal geometry.
                </p>
              </div>
              <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 space-y-2.5">
                <Zap className="w-5 h-5 text-[#670626]" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-[#670626]">
                  Easy Application
                </h3>
                <p className="text-sm text-[#4E0A20] leading-relaxed">
                  Air-release acrylic adhesive lets you align, lift, and smooth bubbles in under 60 seconds.
                </p>
              </div>
              <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 space-y-2.5">
                <ShieldCheck className="w-5 h-5 text-[#670626]" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-[#670626]">
                  Premium Matte Finish
                </h3>
                <p className="text-sm text-[#4E0A20] leading-relaxed">
                  Water-resistant, scuff-resistant 0.18mm vinyl built to survive pockets, wallets, and monsoon rides.
                </p>
              </div>
              <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 space-y-2.5">
                <CreditCard className="w-5 h-5 text-[#670626]" aria-hidden="true" />
                <h3 className="font-display text-base font-semibold text-[#670626]">
                  Made for Daily Tap
                </h3>
                <p className="text-sm text-[#4E0A20] leading-relaxed">
                  Zero NFC signal blocking across DMRC gates, NCMC validators, and contactless readers.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
                Three Simple Steps
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#670626] mt-1">
                How It Works
              </h2>

              <ol className="mt-8 divide-y divide-[#670626]/15">
                <li className="py-5 first:pt-0 flex items-start gap-4">
                  <span className="font-mono-tabular text-sm font-bold text-[#670626] pt-0.5">
                    01.
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#670626]">
                      Choose your favourite skin
                    </h3>
                    <p className="text-sm text-[#4E0A20] mt-1">
                      Select Full Cover for DMRC smart cards or Half Chip for NCMC RuPay transit cards.
                    </p>
                  </div>
                </li>
                <li className="py-5 flex items-start gap-4">
                  <span className="font-mono-tabular text-sm font-bold text-[#670626] pt-0.5">
                    02.
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#670626]">
                      Receive it at your doorstep
                    </h3>
                    <p className="text-sm text-[#4E0A20] mt-1">
                      Dispatched in protective flat sleeves with Pan-India tracking updates.
                    </p>
                  </div>
                </li>
                <li className="py-5 last:pb-0 flex items-start gap-4">
                  <span className="font-mono-tabular text-sm font-bold text-[#670626] pt-0.5">
                    03.
                  </span>
                  <div>
                    <h3 className="font-display text-base font-semibold text-[#670626]">
                      Apply it to your metro card
                    </h3>
                    <p className="text-sm text-[#4E0A20] mt-1">
                      Wipe the card clean, align from the top edge, and press firmly. Ready to tap.
                    </p>
                  </div>
                </li>
              </ol>
            </div>

            <div className="mt-8 pt-6 border-t border-[#670626]/15">
              <Link
                to="/how-to-apply"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#670626] hover:underline"
              >
                <span>View step-by-step application guide</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Genuine Customer Reviews */}
      <section className="bg-[#FFF5F7] border-y border-[#670626]/15 py-12 sm:py-16 lg:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
                Commuter Feedback{reviews.length > 0 ? ` · ${reviews.length} Reviews` : ''}
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#670626] mt-1">
                Customer Reviews
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              {reviews.length > 0 && (
                <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#FFDDE2]/55 border border-[#670626]/15 text-xs font-semibold text-[#670626]">
                  <Star className="w-3.5 h-3.5 fill-[#670626]" aria-hidden="true" />
                  <span>
                    {(
                      reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) /
                      reviews.length
                    ).toFixed(1)}{' '}
                    · {reviews.length} Verified
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setShowReviewForm((prev) => !prev)}
                className="px-5 py-2 rounded-full border border-[#670626]/30 bg-white text-xs font-semibold text-[#670626] hover:border-[#670626] hover:bg-[#FFBDC5]/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {showReviewForm ? 'Close Review Form' : 'Write a Review'}
              </button>
              {reviews.length > 1 && (
                <div className="hidden sm:flex items-center gap-1.5 pl-1">
                  <button
                    type="button"
                    onClick={() => scrollCarouselByPage(-1)}
                    aria-label="Previous reviews"
                    className="w-9 h-9 rounded-full border border-[#670626]/25 bg-white text-[#670626] flex items-center justify-center hover:border-[#670626] hover:bg-[#FFBDC5]/30 transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCarouselByPage(1)}
                    aria-label="Next reviews"
                    className="w-9 h-9 rounded-full border border-[#670626]/25 bg-white text-[#670626] flex items-center justify-center hover:border-[#670626] hover:bg-[#FFBDC5]/30 transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {revMessage && (
            <div className="mb-6 p-3.5 rounded-xl bg-[#FFDDE2]/45 border border-[#670626]/20 text-sm text-[#670626]">
              {revMessage}
            </div>
          )}

          {showReviewForm && (
            <form
              onSubmit={handleReviewSubmit}
              className="mb-8 p-6 rounded-2xl bg-[#FFDDE2]/35 border border-[#670626]/20 grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  value={revName}
                  onChange={(e) => setRevName(e.target.value)}
                  placeholder="Rohan Verma"
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  City
                </label>
                <input
                  type="text"
                  value={revCity}
                  onChange={(e) => setRevCity(e.target.value)}
                  placeholder="New Delhi"
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Skin Purchased (Optional)
                </label>
                <select
                  value={revProduct}
                  onChange={(e) => setRevProduct(e.target.value)}
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                >
                  <option value="">Select skin</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Rating
                </label>
                <select
                  value={revRating}
                  onChange={(e) => setRevRating(Number(e.target.value))}
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Star{n > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Photo URL (Optional)
                </label>
                <input
                  type="url"
                  value={revImageUrl}
                  onChange={(e) => setRevImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Your Review
                </label>
                <textarea
                  required
                  rows={3}
                  value={revComment}
                  onChange={(e) => setRevComment(e.target.value)}
                  placeholder="Share how the fit, finish, and daily metro tap feel..."
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={revSubmitting}
                  className="px-6 py-2.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer"
                >
                  {revSubmitting ? 'Submitting...' : 'Submit Review'}
                </button>
              </div>
            </form>
          )}

          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-[#670626]/15 bg-[#FFDDE2]/35 p-10 text-center">
              <p className="font-display text-base font-semibold text-[#670626]">
                Verified customer reviews appear here
              </p>
              <p className="text-sm text-[#4E0A20] mt-1 max-w-md mx-auto">
                We only display authentic reviews submitted by customers or published by our team. Be the first to share your experience.
              </p>
            </div>
          ) : (
            <div className="relative">
              <div
                ref={reviewsTrackRef}
                onScroll={syncCarouselMetrics}
                role="region"
                aria-roledescription="carousel"
                aria-label="Customer Reviews"
                className="flex gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              >
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    data-review-card
                    className="w-[86%] sm:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)] shrink-0 snap-start rounded-2xl border border-[#670626]/15 bg-white/95 p-5 flex flex-col justify-between gap-4 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1 text-[#670626]">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star
                              key={idx}
                              className="w-3.5 h-3.5 fill-[#670626]"
                              aria-hidden="true"
                            />
                          ))}
                        </div>
                        <span className="text-[11px] font-medium text-[#7A1F3C]">
                          {rev.city}
                        </span>
                      </div>
                      <p className="text-sm text-[#4E0A20] leading-relaxed mt-3 min-h-[2.75rem]">
                        "{rev.comment}"
                      </p>
                      {rev.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxReview(rev)}
                          className="mt-3 w-full h-64 rounded-xl bg-[#110408] border border-[#670626]/15 overflow-hidden p-2 flex items-center justify-center relative group cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#670626]"
                          aria-label={`View full review screenshot for ${rev.productName || rev.customerName}`}
                        >
                          <img
                            src={rev.imageUrl}
                            alt={`Review screenshot${rev.productName ? ` for ${rev.productName}` : ''}`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="max-h-full max-w-full w-auto h-auto object-contain rounded-lg transition-transform duration-200 group-hover:scale-[1.02]"
                          />
                          <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFF5F7]/90 text-[#670626] text-[11px] font-semibold shadow-sm opacity-90 group-hover:opacity-100">
                            <Maximize2 className="w-3 h-3" aria-hidden="true" />
                            <span>View</span>
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="pt-3 border-t border-[#670626]/10 text-xs text-[#7A1F3C] flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#670626] shrink-0">
                        {rev.customerName}
                      </span>
                      {rev.productName && (
                        <span className="truncate text-right" title={rev.productName}>
                          {rev.productName}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>

              {reviews.length > cardsPerView && (() => {
                const totalPages = Math.max(1, Math.ceil(reviews.length / cardsPerView));
                const currentPage = Math.min(
                  totalPages - 1,
                  Math.round(activeReviewIndex / cardsPerView),
                );
                const visibleStart = Math.min(reviews.length, activeReviewIndex + 1);
                const visibleEnd = Math.min(reviews.length, activeReviewIndex + cardsPerView);

                return (
                  <div className="mt-6 flex items-center justify-between gap-4">
                    <span className="text-xs font-medium text-[#7A1F3C] tabular-nums">
                      {visibleStart === visibleEnd
                        ? `${visibleStart} of ${reviews.length}`
                        : `${visibleStart}–${visibleEnd} of ${reviews.length}`}
                    </span>

                    <div className="hidden sm:flex items-center gap-1.5" role="tablist" aria-label="Review pages">
                      {Array.from({ length: totalPages }).map((_, pageIdx) => {
                        const isActive = pageIdx === currentPage;
                        return (
                          <button
                            key={pageIdx}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            aria-label={`Show reviews page ${pageIdx + 1}`}
                            onClick={() => scrollCarouselToPage(pageIdx)}
                            className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
                              isActive
                                ? 'w-7 bg-[#670626]'
                                : 'w-2 bg-[#670626]/25 hover:bg-[#670626]/50'
                            }`}
                          />
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 sm:hidden">
                      <button
                        type="button"
                        onClick={() => scrollCarouselByPage(-1)}
                        disabled={!canScrollPrev && reviews.length <= 1}
                        aria-label="Previous review"
                        className="w-9 h-9 rounded-full border border-[#670626]/25 bg-white text-[#670626] flex items-center justify-center hover:border-[#670626] hover:bg-[#FFBDC5]/30 transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollCarouselByPage(1)}
                        disabled={!canScrollNext && reviews.length <= 1}
                        aria-label="Next review"
                        className="w-9 h-9 rounded-full border border-[#670626]/25 bg-white text-[#670626] flex items-center justify-center hover:border-[#670626] hover:bg-[#FFBDC5]/30 transition-colors cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="hidden sm:flex items-center gap-2 text-xs text-[#7A1F3C]">
                      <span>Swipe or use arrows</span>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </section>

      {/* 7. Instagram Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
              On the Line
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#670626] mt-1">
              Spotted on Instagram
            </h2>
          </div>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Follow @tapdillil</span>
          </a>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="aspect-[4/3] rounded-2xl bg-[#FFF5F7]/70 border border-[#670626]/15 animate-pulse"
              />
            ))}
          </div>
        ) : instagramShowcase.length > 0 ? (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 gap-5 ${
              instagramShowcase.length <= 2
                ? 'lg:grid-cols-2'
                : instagramShowcase.length === 3
                  ? 'lg:grid-cols-3'
                  : 'lg:grid-cols-4'
            }`}
          >
            {instagramShowcase.map(({ product, soldCount }) => (
              <Link
                key={product.id}
                to={`/product/${product.slug}`}
                className="group bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl flex flex-col overflow-hidden hover:-translate-y-0.5 hover:border-[#670626]/40 transition-all duration-200"
              >
                <div className="p-2.5 pb-0">
                  <div className="aspect-[4/3] rounded-xl bg-[#FFDDE2]/45 overflow-hidden">
                    <DualSkinStack
                      frontSrc={product.images[0] || ''}
                      backSrc={product.images[1] || product.backPreviewImage}
                      alt={product.name}
                      title={product.name}
                      subtitle={product.subtitle}
                      accentColor={product.cardAccentColor}
                      hoverFan
                    />
                  </div>
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-[#7A1F3C] capitalize truncate">
                      {soldCount > 0 ? `${soldCount} sold` : product.categorySlug}
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">{formatInr(product.priceInr)}</span>
                    </p>
                    <h3 className="font-display text-base font-semibold text-[#670626] group-hover:underline truncate mt-0.5">
                      {product.name}
                    </h3>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#670626] shrink-0" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#670626]/15 bg-[#FFF5F7] p-10 text-center">
            <p className="font-display text-base font-semibold text-[#670626]">
              Upload your own artwork or follow @tapdillil
            </p>
            <p className="text-sm text-[#4E0A20] mt-1 max-w-md mx-auto">
              Community highlights and most-ordered metro skins appear here as drops go live.
            </p>
          </div>
        )}
      </section>

      {/* 8. FAQ Accordion */}
      <section className="bg-[#FFF5F7] border-y border-[#670626]/15 py-12 sm:py-16 lg:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
              Questions & Answers
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#670626] mt-1">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="divide-y divide-[#670626]/15 border-y border-[#670626]/20">
            {generalFaqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full py-4 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold text-[#670626]">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-[#7A1F3C] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div className="pb-4 text-sm text-[#4E0A20] leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Final Closing CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16">
        <div className="bg-[#670626] text-[#FFF5F7] rounded-2xl px-5 sm:px-10 lg:px-12 py-10 sm:py-14 lg:py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 sm:gap-8">
          <div className="max-w-xl">
            <p className="text-xs uppercase tracking-[0.18em] text-[#FFBDC5] font-semibold">
              Everyday Commute Elevated
            </p>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight mt-2 headline-balance">
              Give your metro card a little personality.
            </h2>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#FFBDC5] text-[#670626] text-sm font-semibold hover:bg-[#FFF5F7] transition-colors whitespace-nowrap shrink-0 w-full sm:w-auto"
          >
            <span>Explore Metro Skins</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {lightboxReview && lightboxReview.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#110408]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Customer review screenshot preview"
          onClick={() => setLightboxReview(null)}
        >
          <div
            className="relative max-w-lg w-full max-h-[92vh] overflow-y-auto rounded-2xl bg-[#FFF5F7] border border-[#670626]/25 p-4 sm:p-5 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[#670626]">
                  {Array.from({ length: lightboxReview.rating }).map((_, idx) => (
                    <Star key={idx} className="w-3.5 h-3.5 fill-[#670626]" aria-hidden="true" />
                  ))}
                  <span className="text-xs font-semibold text-[#7A1F3C] ml-1.5">
                    {lightboxReview.customerName} · {lightboxReview.city}
                  </span>
                </div>
                {lightboxReview.productName && (
                  <p className="text-xs font-medium text-[#670626] mt-0.5 truncate">
                    {lightboxReview.productName}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxReview(null)}
                aria-label="Close review preview"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full border border-[#670626]/20 text-[#670626] hover:bg-[#FFBDC5]/40 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="rounded-xl bg-[#110408] p-2 flex items-center justify-center relative">
              {imageReviews.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const idx = imageReviews.findIndex((r) => r.id === lightboxReview.id);
                      if (idx !== -1) {
                        setLightboxReview(
                          imageReviews[(idx - 1 + imageReviews.length) % imageReviews.length],
                        );
                      }
                    }}
                    aria-label="Previous review screenshot"
                    className="absolute left-2 sm:left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FFF5F7]/90 text-[#670626] flex items-center justify-center hover:bg-white shadow cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const idx = imageReviews.findIndex((r) => r.id === lightboxReview.id);
                      if (idx !== -1) {
                        setLightboxReview(imageReviews[(idx + 1) % imageReviews.length]);
                      }
                    }}
                    aria-label="Next review screenshot"
                    className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#FFF5F7]/90 text-[#670626] flex items-center justify-center hover:bg-white shadow cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
              <img
                src={lightboxReview.imageUrl}
                alt={`Review screenshot${lightboxReview.productName ? ` for ${lightboxReview.productName}` : ''}`}
                className="max-h-[56vh] sm:max-h-[68vh] w-auto object-contain rounded-lg"
              />
            </div>
            <p className="text-sm text-[#4E0A20] leading-relaxed">
              "{lightboxReview.comment}"
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
