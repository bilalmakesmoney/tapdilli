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

export interface CustomSkinCartInput {
  imageUrl: string;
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [soldCounts, setSoldCounts] = useState<Record<number, number>>({});
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [tutorialVideos, setTutorialVideos] = useState<TutorialVideo[]>([]);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);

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
      const res = await fetch('/api/storefront');
      if (!res.ok) {
        throw new Error('Failed to load storefront data.');
      }
      const data = await res.json();
      setSettings(data.settings ?? null);
      setCategories(data.categories ?? []);
      setProducts(data.products ?? []);
      setSoldCounts(data.soldCounts ?? {});
      setFaqs(data.faqs ?? []);
      setReviews(data.reviews ?? []);
      setTutorialVideos(data.tutorialVideos ?? []);
      setRazorpayConfigured(Boolean(data.razorpayConfigured));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load store.');
    } finally {
      setLoading(false);
    }
  }, []);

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
      variant,
      customNote,
      quantity = 1,
      openDrawer = true,
    }: CustomSkinCartInput) => {
      const cleanNote = customNote?.trim().slice(0, 60) || undefined;
      const safeQty = Math.min(20, Math.max(1, Math.floor(quantity)));
      setCart((prev) => {
        const targetKey = getCartItemKey({
          productId: 0,
          variant,
          customImageUrl: imageUrl,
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
            name: 'Custom Metro Card Skin',
            variant,
            priceInr: CUSTOM_SKIN_PRICE_INR,
            image: imageUrl,
            quantity: safeQty,
            maxInventory: 20,
            isCustom: true,
            customImageUrl: imageUrl,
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
