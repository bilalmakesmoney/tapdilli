import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  CartItem,
  Category,
  Faq,
  Product,
  Review,
  SiteSettings,
  TutorialVideo,
} from '../types/store';
import {
  CUSTOM_SKIN_PRICE_INR,
  calculateCartTotals,
  getCartItemKey,
  type CartTotals,
  type DiscountRule,
} from '../utils/commerce';

const CART_STORAGE_KEY = 'tapdilli_cart_v1';
const STOREFRONT_CACHE_KEY = 'tapdilli_storefront_cache_v1';
const STOREFRONT_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

interface StorefrontCachePayload {
  ts: number;
  settings: SiteSettings | null;
  categories: Category[];
  products: Product[];
  soldCounts: Record<number, number>;
  faqs: Faq[];
  reviews: Review[];
  tutorialVideos: TutorialVideo[];
  razorpayConfigured: boolean;
  razorpayMode?: 'live' | 'test' | 'unconfigured';
}

function readStoredStorefront(): StorefrontCachePayload | null {
  try {
    const raw = localStorage.getItem(STOREFRONT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StorefrontCachePayload;
    if (!parsed || typeof parsed.ts !== 'number') return null;
    if (Date.now() - parsed.ts > STOREFRONT_CACHE_MAX_AGE_MS) return null;
    if (!Array.isArray(parsed.products) || !Array.isArray(parsed.categories)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface CustomSkinCartInput {
  imageUrl: string;
  backImageUrl?: string;
  variant: string;
  customNote?: string;
  quantity?: number;
  openDrawer?: boolean;
}

interface StoreContextValue {
  loading: boolean;
  error: string | null;
  settings: SiteSettings | null;
  categories: Category[];
  products: Product[];
  soldCounts: Record<number, number>;
  faqs: Faq[];
  reviews: Review[];
  tutorialVideos: TutorialVideo[];
  razorpayConfigured: boolean;
  razorpayMode: 'live' | 'test' | 'unconfigured';
  cart: CartItem[];
  cartCount: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  appliedDiscount: DiscountRule | null;
  setAppliedDiscount: (discount: DiscountRule | null) => void;
  totals: CartTotals;
  addToCart: (product: Product, variant: string, quantity?: number, openDrawer?: boolean) => void;
  addCustomSkinToCart: (input: CustomSkinCartInput) => void;
  updateQuantity: (itemKey: string, quantity: number) => void;
  removeFromCart: (itemKey: string) => void;
  clearCart: () => void;
  refreshStorefront: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [initialCache] = useState<StorefrontCachePayload | null>(() => readStoredStorefront());
  const [loading, setLoading] = useState(!initialCache);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(() => initialCache?.settings ?? null);
  const [categories, setCategories] = useState<Category[]>(() => initialCache?.categories ?? []);
  const [products, setProducts] = useState<Product[]>(() => initialCache?.products ?? []);
  const [soldCounts, setSoldCounts] = useState<Record<number, number>>(
    () => initialCache?.soldCounts ?? {},
  );
  const [faqs, setFaqs] = useState<Faq[]>(() => initialCache?.faqs ?? []);
  const [reviews, setReviews] = useState<Review[]>(() => initialCache?.reviews ?? []);
  const [tutorialVideos, setTutorialVideos] = useState<TutorialVideo[]>(
    () => initialCache?.tutorialVideos ?? [],
  );
  const [razorpayConfigured, setRazorpayConfigured] = useState(
    () => Boolean(initialCache?.razorpayConfigured),
  );
  const [razorpayMode, setRazorpayMode] = useState<'live' | 'test' | 'unconfigured'>(
    () => initialCache?.razorpayMode ?? (initialCache?.razorpayConfigured ? 'live' : 'unconfigured'),
  );

  const [cart, setCart] = useState<CartItem[]>(() => readStoredCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountRule | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota issues
    }
  }, [cart]);

  const refreshStorefront = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch('/api/storefront', { cache: 'no-cache' });
      if (!res.ok) {
        throw new Error('Failed to load storefront data.');
      }
      const data = await res.json();
      const nextPayload: StorefrontCachePayload = {
        ts: Date.now(),
        settings: data.settings ?? null,
        categories: data.categories ?? [],
        products: data.products ?? [],
        soldCounts: data.soldCounts ?? {},
        faqs: data.faqs ?? [],
        reviews: data.reviews ?? [],
        tutorialVideos: data.tutorialVideos ?? [],
        razorpayConfigured: Boolean(data.razorpayConfigured),
        razorpayMode:
          data.razorpayMode === 'live' || data.razorpayMode === 'test' || data.razorpayMode === 'unconfigured'
            ? data.razorpayMode
            : data.razorpayConfigured
              ? 'live'
              : 'unconfigured',
      };
      setSettings(nextPayload.settings);
      setCategories(nextPayload.categories);
      setProducts(nextPayload.products);
      setSoldCounts(nextPayload.soldCounts);
      setFaqs(nextPayload.faqs);
      setReviews(nextPayload.reviews);
      setTutorialVideos(nextPayload.tutorialVideos);
      setRazorpayConfigured(nextPayload.razorpayConfigured);
      setRazorpayMode(nextPayload.razorpayMode ?? 'unconfigured');
      try {
        localStorage.setItem(STOREFRONT_CACHE_KEY, JSON.stringify(nextPayload));
      } catch {
        // Ignore storage quota issues
      }
    } catch (err) {
      if (!initialCache) {
        setError(err instanceof Error ? err.message : 'Unable to load store.');
      }
    } finally {
      setLoading(false);
    }
  }, [initialCache]);

  useEffect(() => {
    refreshStorefront();
  }, [refreshStorefront]);

  const addToCart = useCallback(
    (product: Product, variant: string, quantity = 1, openDrawer = true) => {
      if (product.inventory <= 0) return;
      setCart((prev) => {
        const targetKey = getCartItemKey({ productId: product.id, variant });
        const idx = prev.findIndex((i) => getCartItemKey(i) === targetKey);
        if (idx >= 0) {
          const next = [...prev];
          const existing = next[idx];
          next[idx] = {
            ...existing,
            quantity: Math.min(product.inventory, existing.quantity + quantity),
            priceInr: product.priceInr,
            maxInventory: product.inventory,
          };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            variant,
            priceInr: product.priceInr,
            image: product.images[0] || '',
            quantity: Math.min(product.inventory, Math.max(1, quantity)),
            maxInventory: product.inventory,
          },
        ];
      });
      if (openDrawer) {
        setCartOpen(true);
      }
    },
    [],
  );

  const addCustomSkinToCart = useCallback(
    ({
      imageUrl,
      backImageUrl,
      variant,
      customNote,
      quantity = 1,
      openDrawer = true,
    }: CustomSkinCartInput) => {
      const cleanNote = customNote?.trim().slice(0, 60) || undefined;
      const cleanBackUrl = backImageUrl?.trim() || undefined;
      const safeQty = Math.min(20, Math.max(1, Math.floor(quantity)));
      setCart((prev) => {
        const targetKey = getCartItemKey({
          productId: 0,
          variant,
          customImageUrl: imageUrl,
          customBackImageUrl: cleanBackUrl,
          customNote: cleanNote,
        });
        const idx = prev.findIndex((i) => getCartItemKey(i) === targetKey);
        if (idx >= 0) {
          const next = [...prev];
          const existing = next[idx];
          next[idx] = {
            ...existing,
            quantity: Math.min(20, existing.quantity + safeQty),
            priceInr: CUSTOM_SKIN_PRICE_INR,
            maxInventory: 20,
          };
          return next;
        }
        return [
          ...prev,
          {
            productId: 0,
            slug: 'custom-metro-skin',
            name: cleanBackUrl ? 'Custom Metro Card Skins (Front + Back)' : 'Custom Metro Card Skin',
            variant,
            priceInr: CUSTOM_SKIN_PRICE_INR,
            image: imageUrl,
            quantity: safeQty,
            maxInventory: 20,
            isCustom: true,
            customImageUrl: imageUrl,
            customBackImageUrl: cleanBackUrl,
            customNote: cleanNote,
          },
        ];
      });
      if (openDrawer) {
        setCartOpen(true);
      }
    },
    [],
  );

  const updateQuantity = useCallback((itemKey: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        return prev.filter((i) => getCartItemKey(i) !== itemKey);
      }
      return prev.map((item) =>
        getCartItemKey(item) === itemKey
          ? { ...item, quantity: Math.min(item.maxInventory, quantity) }
          : item,
      );
    });
  }, []);

  const removeFromCart = useCallback((itemKey: string) => {
    setCart((prev) => prev.filter((i) => getCartItemKey(i) !== itemKey));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedDiscount(null);
  }, []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const totals = useMemo(
    () =>
      calculateCartTotals(
        cart.map((c) => ({ priceInr: c.priceInr, quantity: c.quantity })),
        settings?.shippingFeeInr ?? 49,
        settings?.freeShippingThresholdInr ?? 399,
        appliedDiscount,
      ),
    [cart, settings, appliedDiscount],
  );

  const value: StoreContextValue = {
    loading,
    error,
    settings,
    categories,
    products,
    soldCounts,
    faqs,
    reviews,
    tutorialVideos,
    razorpayConfigured,
    razorpayMode,
    cart,
    cartCount,
    cartOpen,
    setCartOpen,
    searchOpen,
    setSearchOpen,
    appliedDiscount,
    setAppliedDiscount,
    totals,
    addToCart,
    addCustomSkinToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    refreshStorefront,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used inside StoreProvider');
  }
  return ctx;
}
