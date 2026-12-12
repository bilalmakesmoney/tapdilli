import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  CreditCard,
  Instagram,
  Layers,
  ShieldCheck,
  Star,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import { CustomSkinStudio } from '../components/CustomSkinStudio';
import { SkinArtworkMedia } from '../components/SkinArtworkMedia';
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
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [revName, setRevName] = useState('');
  const [revCity, setRevCity] = useState('New Delhi');
  const [revProduct, setRevProduct] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revImageUrl, setRevImageUrl] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revMessage, setRevMessage] = useState<string | null>(null);

<<<<<<< HEAD
  const trendingProducts = products.filter((p) => p.isTrending || p.isBestseller).slice(0, 4);
  const showcaseProducts = trendingProducts.length > 0 ? trendingProducts : products.slice(0, 4);
  const featuredCategories = getLatestSkinPerCategory(categories, products).slice(0, 4);
=======
  const trendingProducts = products.filter((p) => p.isTrending || p.isBestseller).slice(0, 8);
  const showcaseProducts = trendingProducts.length > 0 ? trendingProducts : products.slice(0, 4);
  const featuredCategories = getLatestSkinPerCategory(categories, products);
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7A1F3C]">
              Delhi NCR · Custom Transit Skins
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.55rem] font-semibold tracking-tight text-[#670626] leading-[1.04] mt-4 headline-balance">
              {heroHeading}
            </h1>
            <p className="text-base text-[#4E0A20] leading-relaxed mt-5 max-w-md">
              {heroSubheading}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                to="/how-to-apply"
                className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#FFF5F7]/85 border border-[#670626]/30 text-[#670626] text-sm font-medium hover:border-[#670626] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap shrink-0"
              >
                How It Works
              </Link>
            </div>
            <div className="mt-5">
              <a
                href="#custom-skin-studio"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#670626] hover:underline"
              >
                <span>Or upload your own image onto a metro card</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>
            <div className="mt-9 pt-6 border-t border-[#670626]/15 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#4E0A20] font-medium">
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
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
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
      <section className="bg-[#FFF5F7] border-y border-[#670626]/15 py-16 sm:py-20">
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
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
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
      <section className="bg-[#FFF5F7] border-y border-[#670626]/15 py-16 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
                Commuter Feedback
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#670626] mt-1">
                Customer Reviews
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setShowReviewForm((prev) => !prev)}
              className="px-5 py-2 rounded-full border border-[#670626]/30 bg-white text-xs font-semibold text-[#670626] hover:border-[#670626] hover:bg-[#FFBDC5]/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {showReviewForm ? 'Close Review Form' : 'Write a Review'}
            </button>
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
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-[#670626]/15 bg-white/85 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-1 text-[#670626]">
                      {Array.from({ length: rev.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="w-3.5 h-3.5 fill-[#670626]"
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <p className="text-sm text-[#4E0A20] leading-relaxed mt-3">
                      "{rev.comment}"
                    </p>
                    {rev.imageUrl && (
                      <img
                        src={rev.imageUrl}
                        alt={`Review photo by ${rev.customerName}`}
                        referrerPolicy="no-referrer"
                        className="mt-3 w-full h-36 object-cover rounded-xl border border-[#670626]/15"
                      />
                    )}
                  </div>
                  <div className="pt-3 border-t border-[#670626]/10 text-xs text-[#7A1F3C] flex items-center justify-between">
                    <span className="font-semibold text-[#670626]">
                      {rev.customerName} · {rev.city}
                    </span>
                    {rev.productName && <span>{rev.productName}</span>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 7. Instagram Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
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
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B] transition-colors whitespace-nowrap shrink-0"
          >
            <Instagram className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Follow @tapdillil</span>
          </a>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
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
                    <SkinArtworkMedia
                      src={product.images[0] || ''}
                      alt={product.name}
                      title={product.name}
                      subtitle={product.subtitle}
                      accentColor={product.cardAccentColor}
                      hoverZoom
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
      <section className="bg-[#FFF5F7] border-y border-[#670626]/15 py-16 sm:py-20">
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
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16">
        <div className="bg-[#670626] text-[#FFF5F7] rounded-2xl px-6 sm:px-12 py-14 sm:py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="max-w-xl">
            <p className="text-xs uppercase tracking-[0.18em] text-[#FFBDC5] font-semibold">
              Everyday Commute Elevated
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight mt-2 headline-balance">
              Give your metro card a little personality.
            </h2>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#FFBDC5] text-[#670626] text-sm font-semibold hover:bg-[#FFF5F7] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Explore Metro Skins</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
