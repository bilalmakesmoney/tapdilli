import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Instagram,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatInr, getCartItemKey } from '../utils/commerce';
import { DualSkinStack } from './DualSkinStack';
import { SkinArtworkMedia } from './SkinArtworkMedia';

export function Layout({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const {
    settings,
    products,
    cart,
    cartCount,
    cartOpen,
    setCartOpen,
    searchOpen,
    setSearchOpen,
    totals,
    appliedDiscount,
    setAppliedDiscount,
    updateQuantity,
    removeFromCart,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Metro Skins', to: '/shop' },
    { label: 'How to Apply', to: '/how-to-apply' },
    { label: 'Track Your Order', to: '/track-order' },
    { label: 'Contact', to: '/contact' },
  ];

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    navigate(searchQuery.trim() ? `/shop?q=${encodeURIComponent(searchQuery.trim())}` : '/shop');
  };

  const quickSearchMatches = searchQuery.trim()
    ? products
        .filter((p) =>
          `${p.name} ${p.subtitle} ${p.categorySlug}`
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase()),
        )
        .slice(0, 4)
    : [];

  const handleApplyPromo = async (e: FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    setPromoLoading(true);
    setPromoError(null);
    try {
      const res = await fetch('/api/discounts/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotalInr: totals.subtotalInr }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPromoError(data.error || 'Invalid code.');
      } else {
        setAppliedDiscount(data.discount);
        setPromoInput('');
      }
    } catch {
      setPromoError('Unable to verify discount code.');
    } finally {
      setPromoLoading(false);
    }
  };

  const instagramHref = settings?.instagramUrl || 'https://www.instagram.com/tapdillil';

  return (
    <div className="min-h-screen flex flex-col bg-[#FFBDC5] text-[#670626] overflow-x-clip">
      {/* Slim Non-Sticky Announcement Bar */}
      {settings?.announcementActive !== false && (
        <div className="bg-[#670626] text-[#FFBDC5] text-[11px] sm:text-xs py-1.5 sm:py-2 px-3 sm:px-4 text-center">
          <p className="max-w-6xl mx-auto leading-snug font-medium tracking-wide">
            {settings?.announcementText ||
              'Free shipping above ₹399 · Precision-cut for DMRC & NCMC Metro Cards'}
          </p>
        </div>
      )}

      {/* Sticky 3-Zone Header */}
      <header className="sticky top-0 z-40 h-13 sm:h-14 bg-[#FFBDC5]/90 backdrop-blur-md border-b border-[#670626]/15">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-6 lg:gap-8">
          {/* Left: Brand Wordmark */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden min-w-[44px] min-h-[44px] -ml-2 flex items-center justify-center text-[#670626] hover:text-[#4B041B]"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <Link
              to="/"
              className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#670626] whitespace-nowrap shrink-0"
            >
              TAPDILLI
            </Link>
          </div>

          {/* Centre: Primary Nav Links */}
          <nav
            aria-label="Main navigation"
            className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-[#670626]/80"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `whitespace-nowrap shrink-0 py-1 border-b transition-colors ${
                    isActive
                      ? 'text-[#670626] border-[#670626] font-semibold'
                      : 'border-transparent hover:text-[#670626] hover:border-[#670626]/40'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Right: Search & Shopping Bag */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search skins"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-[#670626] hover:bg-[#FFF5F7]/60 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping bag, ${cartCount} items`}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 min-h-[38px] rounded-full text-xs font-semibold text-[#670626] bg-[#FFF5F7]/85 border border-[#670626]/25 hover:border-[#670626] hover:bg-[#FFF5F7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              <span className="font-mono-tabular">{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Minimal Editorial Footer */}
      <footer className="bg-[#FFF5F7] border-t border-[#670626]/15 mt-14 sm:mt-20 text-[#670626]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
            <div className="sm:col-span-2 lg:col-span-4 space-y-4">
              <Link to="/" className="font-display text-2xl font-semibold tracking-tight text-[#670626]">
                TAPDILLI
              </Link>
              <p className="text-sm text-[#4E0A20] leading-relaxed max-w-xs">
                Custom architectural and streetwear-inspired metro card skins crafted for daily commuters across India.
              </p>
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#670626] hover:underline transition-colors"
              >
                <Instagram className="w-4 h-4" aria-hidden="true" />
                <span>@tapdillil</span>
              </a>
            </div>

            <div className="lg:col-span-2 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#670626]">
                Shop
              </p>
              <ul className="space-y-2 text-sm text-[#4E0A20]">
                <li>
                  <Link to="/shop" className="hover:text-[#670626] hover:underline">
                    All Metro Skins
                  </Link>
                </li>
                <li>
                  <Link to="/shop?filter=bestsellers" className="hover:text-[#670626] hover:underline">
                    Bestsellers
                  </Link>
                </li>
                <li>
                  <Link to="/shop?filter=new-arrivals" className="hover:text-[#670626] hover:underline">
                    New Arrivals
                  </Link>
                </li>
                <li>
                  <Link to="/how-to-apply" className="hover:text-[#670626] hover:underline">
                    How to Apply
                  </Link>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#670626]">
                Customer Support
              </p>
              <ul className="space-y-2 text-sm text-[#4E0A20]">
                <li>
                  <Link to="/track-order" className="hover:text-[#670626] hover:underline">
                    Track Your Order
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[#670626] hover:underline">
                    Contact Us
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-[#670626] hover:underline">
                    Admin Dashboard
                  </Link>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#670626]">
                Policies
              </p>
              <ul className="space-y-2 text-sm text-[#4E0A20]">
                <li>
                  <Link to="/policies/shipping" className="hover:text-[#670626] hover:underline">
                    Shipping Policy
                  </Link>
                </li>
                <li>
                  <Link to="/policies/refund-replacement" className="hover:text-[#670626] hover:underline">
                    Refund & Replacement Policy
                  </Link>
                </li>
                <li>
                  <Link to="/policies/privacy" className="hover:text-[#670626] hover:underline">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/policies/terms" className="hover:text-[#670626] hover:underline">
                    Terms & Conditions
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-6 border-t border-[#670626]/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#7A1F3C]">
            <p>© {new Date().getFullYear()} TAPDILLI. All rights reserved.</p>
            <p>Auto-Verified UPI (FamPay, GPay, PhonePe, Paytm) & Card Payments via Razorpay · Pan-India Dispatch</p>
          </div>
        </div>
      </footer>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-[#2C0210]/55"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#FFF5F7] text-[#670626] h-full p-5 sm:p-6 flex flex-col justify-between gap-6 overflow-y-auto z-10 border-r border-[#670626]/15 rounded-r-2xl">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#670626]/15">
                <span className="font-display text-xl font-semibold tracking-tight">
                  TAPDILLI
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 text-[#670626] hover:text-[#4B041B]"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <nav className="mt-6 flex flex-col gap-3">
                {navItems.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    className="py-2 text-base font-medium text-[#670626] hover:text-[#4B041B] border-b border-[#670626]/10"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
            <div className="pt-4 border-t border-[#670626]/15 space-y-3">
              <Link
                to="/shop"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center gap-2 bg-[#670626] text-[#FFF5F7] py-3 rounded-full text-sm font-medium hover:bg-[#4B041B]"
              >
                Explore Metro Skins
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 text-xs text-[#4E0A20] py-2"
              >
                <Instagram className="w-4 h-4" aria-hidden="true" />
                Follow @tapdillil
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Search Overlay */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#2C0210]/50 backdrop-blur-xs flex items-start justify-center pt-8 sm:pt-16 px-3 sm:px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="bg-[#FFF5F7] text-[#670626] w-full max-w-xl max-h-[85vh] overflow-y-auto border border-[#670626]/20 rounded-2xl p-4 sm:p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold">Search Metro Skins</h2>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#670626] hover:text-[#4B041B]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Monolith, Rose Atelier, Heritage..."
                className="flex-1 min-w-0 bg-white border border-[#670626]/25 rounded-full px-4 py-2.5 text-sm text-[#670626] placeholder:text-[#7A1F3C]/70 focus:outline-none focus:border-[#670626]"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer shrink-0"
              >
                Search
              </button>
            </form>

            {quickSearchMatches.length > 0 && (
              <div className="mt-4 divide-y divide-[#670626]/10 border-t border-[#670626]/15">
                {quickSearchMatches.map((prod) => (
                  <Link
                    key={prod.id}
                    to={`/product/${prod.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between py-3 hover:bg-[#FFBDC5]/20 px-2 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-9 bg-[#FFDDE2]/40 rounded-md overflow-hidden shrink-0">
                        <SkinArtworkMedia
                          src={prod.images[0] || ''}
                          alt={prod.name}
                          compact
                        />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-[#670626]">{prod.name}</p>
                        <p className="text-xs text-[#7A1F3C]">{prod.subtitle}</p>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-sm font-medium text-[#670626]">
                      {formatInr(prod.priceInr)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Slide-Over Shopping Bag Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="fixed inset-0 bg-[#2C0210]/50 backdrop-blur-xs" onClick={() => setCartOpen(false)} />
          <aside
            aria-label="Shopping Bag"
            className="relative w-full max-w-md bg-[#FFF5F7] text-[#670626] h-full flex flex-col justify-between z-10 border-l border-[#670626]/15 sm:rounded-l-2xl overflow-hidden shadow-2xl"
          >
            <div className="p-5 border-b border-[#670626]/20 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold">
                  Your Bag ({cartCount})
                </h2>
                <p className="text-xs text-[#7A1F3C] mt-0.5">
                  {totals.freeShippingRemainingInr > 0
                    ? `Add ${formatInr(totals.freeShippingRemainingInr)} more for free Pan-India shipping`
                    : 'Free Pan-India shipping unlocked'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
                className="p-2 text-[#670626] hover:text-[#4B041B]"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 divide-y divide-[#670626]/15">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-16">
                  <ShoppingBag className="w-8 h-8 text-[#670626]/35 mb-3" aria-hidden="true" />
                  <p className="font-display text-base font-semibold text-[#670626]">
                    Your bag is empty
                  </p>
                  <p className="text-sm text-[#7A1F3C] mt-1 max-w-xs">
                    Explore precision-cut matte metro card skins—2 skins (Front + Back) starting at ₹99.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/shop');
                    }}
                    className="mt-5 px-6 py-2.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer"
                  >
                    Browse Metro Skins
                  </button>
                </div>
              ) : (
                cart.map((item) => {
                  const itemKey = getCartItemKey(item);
                  return (
                    <div key={itemKey} className="py-4 flex gap-4 first:pt-0">
                      <div className="w-20 h-14 bg-[#FFDDE2]/40 border border-[#670626]/15 shrink-0 rounded-lg overflow-hidden">
                        {item.customBackImageUrl ? (
                          <DualSkinStack
                            frontSrc={item.image}
                            backSrc={item.customBackImageUrl}
                            alt={item.name}
                            hoverFan={false}
                            showLabels={false}
                          />
                        ) : (
                          <SkinArtworkMedia
                            src={item.image}
                            alt={item.name}
                            compact
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          {item.isCustom ? (
                            <span className="text-sm font-semibold text-[#670626] truncate">
                              {item.name}
                            </span>
                          ) : (
                            <Link
                              to={`/product/${item.slug}`}
                              onClick={() => setCartOpen(false)}
                              className="text-sm font-semibold text-[#670626] hover:underline truncate"
                            >
                              {item.name}
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => removeFromCart(itemKey)}
                            aria-label={`Remove ${item.name}`}
                            className="text-[#7A1F3C] hover:text-red-800 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="text-xs text-[#7A1F3C] mt-0.5">{item.variant}</p>
                        {item.customNote && (
                          <p className="text-[11px] text-[#4E0A20] mt-0.5 truncate">
                            Note: {item.customNote}
                          </p>
                        )}
                        <div className="flex items-center justify-between mt-3">
                          <div className="inline-flex items-center border border-[#670626]/25 bg-white rounded-full overflow-hidden">
                            <button
                              type="button"
                              onClick={() => updateQuantity(itemKey, item.quantity - 1)}
                              aria-label={`Decrease quantity of ${item.name}`}
                              className="p-1.5 text-[#670626] hover:bg-[#FFBDC5]/30"
                            >
                              <Minus className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <span className="px-2.5 text-xs font-mono-tabular">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(itemKey, item.quantity + 1)}
                              aria-label={`Increase quantity of ${item.name}`}
                              className="p-1.5 text-[#670626] hover:bg-[#FFBDC5]/30"
                            >
                              <Plus className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </div>
                          <span className="font-mono-tabular text-sm font-semibold">
                            {formatInr(item.priceInr * item.quantity)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 border-t border-[#670626]/15 bg-[#FFDDE2]/45 space-y-4">
                <form onSubmit={handleApplyPromo} className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Discount code (e.g. TAP10)"
                    className="flex-1 bg-white border border-[#670626]/25 rounded-full px-3.5 py-2 text-xs uppercase font-mono-tabular text-[#670626] placeholder:text-[#7A1F3C]/70 focus:outline-none focus:border-[#670626]"
                  />
                  <button
                    type="submit"
                    disabled={promoLoading}
                    className="px-4 py-2 rounded-full border border-[#670626] text-xs font-medium text-[#670626] hover:bg-[#670626] hover:text-[#FFF5F7] transition-colors cursor-pointer"
                  >
                    {promoLoading ? 'Checking' : 'Apply'}
                  </button>
                </form>
                {promoError && <p className="text-xs text-red-800">{promoError}</p>}
                {appliedDiscount && (
                  <div className="flex items-center justify-between text-xs text-emerald-900 bg-emerald-50 border border-emerald-300 rounded-lg px-3 py-1.5">
                    <span>{totals.discountMessage}</span>
                    <button
                      type="button"
                      onClick={() => setAppliedDiscount(null)}
                      className="underline ml-2"
                    >
                      Remove
                    </button>
                  </div>
                )}

                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between text-[#4E0A20]">
                    <span>Subtotal</span>
                    <span className="font-mono-tabular">{formatInr(totals.subtotalInr)}</span>
                  </div>
                  {totals.discountInr > 0 && (
                    <div className="flex justify-between text-emerald-900">
                      <span>Discount</span>
                      <span className="font-mono-tabular">-{formatInr(totals.discountInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#4E0A20]">
                    <span>Shipping</span>
                    <span className="font-mono-tabular text-xs">
                      {totals.shippingInr === 0
                        ? 'Free'
                        : `From ${formatInr(settings?.shippingFeeInr ?? 49)} (by region)`}
                    </span>
                  </div>
                  {totals.shippingInr > 0 && (
                    <p className="text-[11px] text-[#7A1F3C]">
                      Delhi ₹{settings?.shippingFeeInr ?? 49} · Delhi NCR ₹69 · Other States ₹99
                    </p>
                  )}
                  <div className="flex justify-between font-semibold text-[#670626] pt-2 border-t border-[#670626]/15">
                    <span>{totals.shippingInr === 0 ? 'Total' : 'Estimated Total'}</span>
                    <span className="font-mono-tabular text-base">
                      {formatInr(totals.totalInr)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate('/checkout');
                  }}
                  className="w-full py-3.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
