import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  LogIn,
  LogOut,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  auth,
  authFetch,
  clearLocalAdminToken,
  getLocalAdminToken,
  logOut,
  setLocalAdminToken,
  signInWithGoogle,
} from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import type {
  Category,
  ContactMessage,
  DiscountCode,
  Faq,
  OrderRecord,
  Product,
  Review,
  SiteSettings,
  TutorialVideo,
} from '../types/store';
import {
  formatInr,
  mergeUploadedProductImage,
  parseImageUrlsInput,
  promoteProductImageToPrimary,
  removeProductImageAt,
} from '../utils/commerce';
import { SkinArtworkMedia } from '../components/SkinArtworkMedia';

type AdminTab = 'products' | 'orders' | 'content' | 'settings';

export function AdminPage() {
  const { refreshStorefront } = useStore();
  const [user, setUser] = useState<User | null>(null);
  const [localAdminEmail, setLocalAdminEmail] = useState<string | null>(null);
  const [localLoginEnabled, setLocalLoginEnabled] = useState(false);
  const [localEmailInput, setLocalEmailInput] = useState('');
  const [localPasswordInput, setLocalPasswordInput] = useState('');
  const [localSigningIn, setLocalSigningIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tab, setTab] = useState<AdminTab>('products');
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Dashboard state
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [videos, setVideos] = useState<TutorialVideo[]>([]);
  const [discounts, setDiscounts] = useState<DiscountCode[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [settings, setSettings] = useState<SiteSettings | null>(null);

  // Order search
  const [orderQuery, setOrderQuery] = useState('');

  // Product editor state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pName, setPName] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCategory, setPCategory] = useState('minimal');
  const [pPrice, setPPrice] = useState('99');
  const [pOrigPrice, setPOrigPrice] = useState('');
  const [pInventory, setPInventory] = useState('50');
  const [pBadge, setPBadge] = useState('');
  const [pVariants, setPVariants] = useState(
    'Matte Vinyl (Full Cover), Matte Vinyl (Half Chip)',
  );
  const [pImages, setPImages] = useState('');
  const [pTrending, setPTrending] = useState(true);
  const [pBestseller, setPBestseller] = useState(false);
  const [pNewArrival, setPNewArrival] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Category quick-add
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // FAQ quick-add
  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqCat, setFaqCat] = useState('general');

  // Video quick-add
  const [vidTitle, setVidTitle] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidDur, setVidDur] = useState('0:45');

  // Discount quick-add
  const [discCode, setDiscCode] = useState('');
  const [discType, setDiscType] = useState<'percent' | 'flat'>('percent');
  const [discVal, setDiscVal] = useState('10');
  const [discMin, setDiscMin] = useState('199');

  const loadDashboard = useCallback(async (query = '') => {
    setLoadingData(true);
    try {
      const res = await authFetch(
        `/api/admin/dashboard${query ? `?orderQuery=${encodeURIComponent(query)}` : ''}`,
      );
      if (!res.ok) throw new Error('Failed to load dashboard.');
      const data = await res.json();
      setProducts(data.products || []);
      setCategories(data.categories || []);
      setOrders(data.orders || []);
      setFaqs(data.faqs || []);
      setReviews(data.reviews || []);
      setVideos(data.tutorialVideos || []);
      setDiscounts(data.discountCodes || []);
      setMessages(data.contactMessages || []);
      setSettings(data.settings || null);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/admin/auth-config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setLocalLoginEnabled(Boolean(data.localLoginEnabled));
      })
      .catch(() => {
        // Ignore auth-config fetch errors
      });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthError(null);
      if (!nextUser) {
        const localToken = getLocalAdminToken();
        if (!localToken) {
          setLocalAdminEmail(null);
          setIsAdmin(false);
          setAuthReady(true);
          return;
        }
        try {
          const res = await authFetch('/api/admin/me');
          if (!res.ok) {
            clearLocalAdminToken();
            setLocalAdminEmail(null);
            setIsAdmin(false);
          } else {
            const me = await res.json();
            setLocalAdminEmail(me.email || null);
            setIsAdmin(true);
            await loadDashboard();
          }
        } catch {
          clearLocalAdminToken();
          setLocalAdminEmail(null);
          setIsAdmin(false);
        } finally {
          setAuthReady(true);
        }
        return;
      }
      try {
        const res = await authFetch('/api/admin/me');
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setIsAdmin(false);
          setAuthError(data.error || 'Signed-in account does not have admin access.');
        } else {
          clearLocalAdminToken();
          setLocalAdminEmail(null);
          setIsAdmin(true);
          await loadDashboard();
        }
      } catch {
        setIsAdmin(false);
        setAuthError('Unable to verify admin credentials.');
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [loadDashboard]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  };

  const handleLocalSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLocalSigningIn(true);
    try {
      const res = await fetch('/api/admin/local-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: localEmailInput.trim(),
          password: localPasswordInput,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'Local admin sign-in failed.');
        return;
      }
      setLocalAdminToken(data.token);
      const meRes = await authFetch('/api/admin/me');
      if (!meRes.ok) {
        clearLocalAdminToken();
        const meErr = await meRes.json().catch(() => ({}));
        setAuthError(meErr.error || 'Unable to verify local admin session.');
        return;
      }
      const me = await meRes.json();
      setLocalAdminEmail(me.email || data.email);
      setLocalPasswordInput('');
      setIsAdmin(true);
      await loadDashboard();
    } catch {
      setAuthError('Unable to reach local admin authentication endpoint.');
    } finally {
      setLocalSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setLocalAdminEmail(null);
    setIsAdmin(false);
  };

  const resetProductForm = () => {
    setEditingId(null);
    setPName('');
    setPSubtitle('');
    setPDesc('');
    setPCategory(categories[0]?.slug || 'minimal');
    setPPrice('99');
    setPOrigPrice('');
    setPInventory('50');
    setPBadge('');
    setPVariants('Matte Vinyl (Full Cover), Matte Vinyl (Half Chip)');
    setPImages('');
    setPTrending(true);
    setPBestseller(false);
    setPNewArrival(false);
  };

  const startEditProduct = (prod: Product) => {
    setEditingId(prod.id);
    setPName(prod.name);
    setPSubtitle(prod.subtitle);
    setPDesc(prod.description);
    setPCategory(prod.categorySlug);
    setPPrice(String(prod.priceInr));
    setPOrigPrice(prod.originalPriceInr ? String(prod.originalPriceInr) : '');
    setPInventory(String(prod.inventory));
    setPBadge(prod.badge || '');
    setPVariants(prod.variants.join(', '));
    setPImages(prod.images.join(', '));
    setPTrending(prod.isTrending);
    setPBestseller(prod.isBestseller);
    setPNewArrival(prod.isNewArrival);
  };

  const handleImageFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsDataURL(file);
      });
      const res = await authFetch('/api/admin/upload', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setPImages((prev) => mergeUploadedProductImage(prev, data.url));
      setFeedback('Image uploaded and added to product.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: pName,
      subtitle: pSubtitle,
      description: pDesc,
      categorySlug: pCategory,
      priceInr: Number(pPrice),
      originalPriceInr: pOrigPrice ? Number(pOrigPrice) : null,
      inventory: Number(pInventory),
      badge: pBadge || null,
      variants: pVariants
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      images: pImages
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      isTrending: pTrending,
      isBestseller: pBestseller,
      isNewArrival: pNewArrival,
    };

    const url = editingId ? `/api/admin/products/${editingId}` : '/api/admin/products';
    const method = editingId ? 'PUT' : 'POST';
    const res = await authFetch(url, {
      method,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      resetProductForm();
      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
      setFeedback(editingId ? 'Product updated.' : 'Product added.');
    } else {
      const data = await res.json().catch(() => ({}));
      setFeedback(data.error || 'Could not save product.');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    const res = await authFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
      setFeedback('Product deleted.');
    }
  };

  const handleUpdateOrder = async (
    orderId: number,
    orderStatus: string,
    courierName: string,
    trackingNumber: string,
    trackingUrl: string,
  ) => {
    const res = await authFetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ orderStatus, courierName, trackingNumber, trackingUrl }),
    });
    if (res.ok) {
      await loadDashboard(orderQuery);
      setFeedback('Order tracking updated.');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
      setFeedback('Storefront settings saved.');
    }
  };

  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-[#670626]">
        Verifying admin session...
      </div>
    );
  }

  const activeEmail = user?.email || localAdminEmail;

  if ((!user && !localAdminEmail) || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-[#670626]">
        <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-8 space-y-5 text-center">
          <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
            Protected Workspace
          </p>
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            TAPDILLI Admin Dashboard
          </h1>
          <p className="text-sm text-[#4E0A20]">
            Sign in with the store owner account to manage metro skins, orders, tracking details, homepage content, and shipping settings.
          </p>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs text-red-900">
              {authError}
            </div>
          )}

          {!user && !localAdminEmail ? (
            <div className="space-y-5">
              <button
                type="button"
                onClick={handleSignIn}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Sign In with Google</span>
              </button>

              {localLoginEnabled && (
                <form
                  onSubmit={handleLocalSignIn}
                  className="pt-5 border-t border-[#670626]/15 space-y-3 text-left"
                >
                  <p className="text-xs uppercase tracking-[0.14em] text-[#7A1F3C] font-semibold text-center">
                    Or sign in with local admin credentials
                  </p>
                  <div>
                    <label className="block text-xs font-medium text-[#670626] mb-1">
                      Admin Email
                    </label>
                    <input
                      type="email"
                      required
                      value={localEmailInput}
                      onChange={(e) => setLocalEmailInput(e.target.value)}
                      placeholder="owner@example.com"
                      className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-sm text-[#670626]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#670626] mb-1">
                      Local Admin Password
                    </label>
                    <input
                      type="password"
                      required
                      value={localPasswordInput}
                      onChange={(e) => setLocalPasswordInput(e.target.value)}
                      placeholder="Enter ADMIN_PASSWORD from .env"
                      className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-sm text-[#670626]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={localSigningIn}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-white border border-[#670626]/30 text-[#670626] text-sm font-medium hover:border-[#670626] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>{localSigningIn ? 'Signing in...' : 'Sign In Locally'}</span>
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#7A1F3C]">
                Signed in as {activeEmail}
              </p>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border border-[#670626]/25 text-xs font-medium text-[#670626] hover:border-[#670626] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 text-[#670626]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#670626]/15 pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
            Store Management · {activeEmail}
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-tight mt-1">
            TAPDILLI Admin
          </h1>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#FFF5F7] border border-[#670626]/25 text-xs font-medium text-[#670626] hover:border-[#670626] cursor-pointer self-start"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sign Out</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#670626]/15 pb-4">
        {[
          { id: 'products', label: `Products (${products.length})` },
          { id: 'orders', label: `Orders (${orders.length})` },
          { id: 'content', label: 'Homepage, FAQs & Videos' },
          { id: 'settings', label: 'Settings, Promos & Inbox' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as AdminTab)}
            className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-[#670626] text-[#FFF5F7]'
                : 'bg-[#FFF5F7] border border-[#670626]/20 text-[#670626] hover:border-[#670626]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-[#FFF5F7] border border-[#670626]/25 text-sm text-[#670626] flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-xs underline font-semibold">
            Dismiss
          </button>
        </div>
      )}

      {loadingData && (
        <p className="text-xs text-[#4E0A20]">Syncing database records...</p>
      )}

      {/* TAB 1: PRODUCTS */}
      {tab === 'products' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#670626]/15 pb-3">
              <h2 className="font-display text-lg font-semibold">
                {editingId ? 'Edit Metro Skin' : 'Add New Metro Skin'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="text-xs underline text-[#7A1F3C]"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={pName}
                  onChange={(e) => setPName(e.target.value)}
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm text-[#670626]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Subtitle
                </label>
                <input
                  type="text"
                  value={pSubtitle}
                  onChange={(e) => setPSubtitle(e.target.value)}
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm text-[#670626]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Category
                </label>
                <select
                  value={pCategory}
                  onChange={(e) => setPCategory(e.target.value)}
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm text-[#670626]"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Badge (Optional)
                </label>
                <input
                  type="text"
                  value={pBadge}
                  onChange={(e) => setPBadge(e.target.value)}
                  placeholder="Bestseller / New Arrival"
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm text-[#670626]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Price (₹)
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={pPrice}
                  onChange={(e) => setPPrice(e.target.value)}
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm font-mono-tabular text-[#670626]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Original Price (₹, Optional)
                </label>
                <input
                  type="number"
                  value={pOrigPrice}
                  onChange={(e) => setPOrigPrice(e.target.value)}
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm font-mono-tabular text-[#670626]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Inventory Count
                </label>
                <input
                  type="number"
                  min={0}
                  value={pInventory}
                  onChange={(e) => setPInventory(e.target.value)}
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm font-mono-tabular text-[#670626]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Variants (Comma-separated)
                </label>
                <input
                  type="text"
                  value={pVariants}
                  onChange={(e) => setPVariants(e.target.value)}
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm text-[#670626]"
                />
              </div>
              <div className="sm:col-span-2 space-y-2.5">
                <label className="block text-xs font-medium text-[#670626]">
                  Skin Image URLs (First image shows on Product Card)
                </label>
                <textarea
                  rows={2}
                  value={pImages}
                  onChange={(e) => setPImages(e.target.value)}
                  placeholder="/uploads/your-skin.jpg"
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-xs font-mono-tabular text-[#670626]"
                />
                {parseImageUrlsInput(pImages).length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {parseImageUrlsInput(pImages).map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        className="bg-white border border-[#670626]/20 rounded-xl p-2 space-y-1.5"
                      >
                        <div className="aspect-[4/3] rounded-lg overflow-hidden bg-[#FFDDE2]/40">
                          <SkinArtworkMedia
                            src={imgUrl}
                            alt={`Skin preview ${idx + 1}`}
                            compact
                          />
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          {idx === 0 ? (
                            <span className="font-semibold text-[#670626]">Primary</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setPImages((prev) => promoteProductImageToPrimary(prev, idx))
                              }
                              className="text-[#670626] hover:underline font-medium cursor-pointer"
                            >
                              Make Primary
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setPImages((prev) => removeProductImageAt(prev, idx))
                            }
                            className="text-[#7A1F3C] hover:text-red-800 cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#670626]/30 text-xs font-medium cursor-pointer hover:border-[#670626]">
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{uploadingImg ? 'Uploading...' : 'Upload Image File'}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageFileUpload}
                    className="sr-only"
                  />
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#670626] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm text-[#670626]"
                />
              </div>
              <div className="sm:col-span-2 flex flex-wrap gap-4 pt-1 text-xs text-[#4E0A20]">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={pTrending}
                    onChange={(e) => setPTrending(e.target.checked)}
                  />
                  Trending
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={pBestseller}
                    onChange={(e) => setPBestseller(e.target.checked)}
                  />
                  Bestseller
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={pNewArrival}
                    onChange={(e) => setPNewArrival(e.target.checked)}
                  />
                  New Arrival
                </label>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] cursor-pointer"
            >
              {editingId ? 'Save Product Changes' : 'Add Product'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl overflow-hidden divide-y divide-[#670626]/15">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-16 h-12 rounded-lg border border-[#670626]/15 shrink-0 bg-[#FFDDE2]/40 overflow-hidden">
                      <SkinArtworkMedia
                        src={prod.images[0] || ''}
                        alt={prod.name}
                        compact
                      />
                    </div>
                    <div>
                      <p className="font-display text-sm font-semibold">{prod.name}</p>
                      <p className="text-xs text-[#7A1F3C]">
                        <span className="font-mono-tabular">{formatInr(prod.priceInr)}</span> ·{' '}
                        {prod.inventory} in stock · {prod.categorySlug}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditProduct(prod)}
                      className="px-3.5 py-1.5 rounded-full bg-white border border-[#670626]/25 text-xs font-medium hover:border-[#670626] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProduct(prod.id)}
                      aria-label={`Delete ${prod.name}`}
                      className="p-2 rounded-full bg-white border border-[#670626]/20 text-[#7A1F3C] hover:text-red-800 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Category Manager */}
            <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 space-y-4">
              <h3 className="font-display text-base font-semibold">Categories</h3>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="inline-flex items-center gap-2 bg-white border border-[#670626]/25 px-3 py-1.5 text-xs"
                  >
                    <span>{cat.name}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/categories/${cat.id}`, {
                          method: 'DELETE',
                        });
                        await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                      }}
                      className="text-[#7A1F3C] hover:text-red-800"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await authFetch('/api/admin/categories', {
                    method: 'POST',
                    body: JSON.stringify({ name: catName, description: catDesc }),
                  });
                  setCatName('');
                  setCatDesc('');
                  await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="New category name"
                  className="bg-white border border-[#670626]/30 px-3 py-1.5 text-xs flex-1"
                />
                <input
                  type="text"
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="bg-white border border-[#670626]/30 px-3 py-1.5 text-xs flex-1"
                />
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B]"
                >
                  Add Category
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ORDERS */}
      {tab === 'orders' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadDashboard(orderQuery);
            }}
            className="flex gap-2 max-w-md"
          >
            <input
              type="search"
              value={orderQuery}
              onChange={(e) => setOrderQuery(e.target.value)}
              placeholder="Search Order ID, customer name, or phone..."
              className="flex-1 bg-[#FFF5F7] border border-[#670626]/30 px-3.5 py-2 text-sm text-[#670626]"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#670626] text-[#FFF5F7] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#4B041B]"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              Search
            </button>
          </form>

          {orders.length === 0 ? (
            <div className="bg-[#FFF5F7] border border-[#670626]/25 p-10 text-center text-sm text-[#4E0A20]">
              No verified orders found.
            </div>
          ) : (
            <div className="space-y-4">
              {orders.map((ord) => (
                <OrderAdminRow key={ord.id} order={ord} onSave={handleUpdateOrder} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: HOMEPAGE, FAQS, REVIEWS, VIDEOS */}
      {tab === 'content' && (
        <div className="space-y-8">
          {settings && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-[#FFF5F7] border border-[#670626]/25 p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold border-b border-[#670626]/20 pb-3">
                Hero & Promotional Banner
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    Announcement Banner Text
                  </label>
                  <input
                    type="text"
                    value={settings.announcementText}
                    onChange={(e) =>
                      setSettings({ ...settings, announcementText: e.target.value })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={settings.announcementActive}
                      onChange={(e) =>
                        setSettings({ ...settings, announcementActive: e.target.checked })
                      }
                    />
                    Show announcement bar
                  </label>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    Hero Heading
                  </label>
                  <input
                    type="text"
                    value={settings.heroHeading}
                    onChange={(e) =>
                      setSettings({ ...settings, heroHeading: e.target.value })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    Hero Image URL
                  </label>
                  <input
                    type="text"
                    value={settings.heroImageUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, heroImageUrl: e.target.value })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    Hero Subheading
                  </label>
                  <textarea
                    rows={2}
                    value={settings.heroSubheading}
                    onChange={(e) =>
                      setSettings({ ...settings, heroSubheading: e.target.value })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B] cursor-pointer"
              >
                Save Homepage Hero & Banner
              </button>
            </form>
          )}

          {/* Tutorial Videos */}
          <div className="bg-[#FFF5F7] border border-[#670626]/25 p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Tutorial Videos</h2>
            <div className="divide-y divide-[#670626]/15">
              {videos.map((v) => (
                <div key={v.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{v.title}</p>
                    <p className="text-xs text-[#7A1F3C] font-mono-tabular">{v.videoUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await authFetch(`/api/admin/videos/${v.id}`, { method: 'DELETE' });
                      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                    }}
                    className="text-xs text-red-800 underline"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await authFetch('/api/admin/videos', {
                  method: 'POST',
                  body: JSON.stringify({
                    title: vidTitle,
                    description: vidDesc,
                    videoUrl: vidUrl,
                    durationLabel: vidDur,
                  }),
                });
                setVidTitle('');
                setVidDesc('');
                setVidUrl('');
                await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#670626]/20"
            >
              <input
                type="text"
                required
                value={vidTitle}
                onChange={(e) => setVidTitle(e.target.value)}
                placeholder="Video title"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs"
              />
              <input
                type="url"
                required
                value={vidUrl}
                onChange={(e) => setVidUrl(e.target.value)}
                placeholder="YouTube / Vimeo / MP4 URL"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={vidDesc}
                onChange={(e) => setVidDesc(e.target.value)}
                placeholder="Short description"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={vidDur}
                  onChange={(e) => setVidDur(e.target.value)}
                  placeholder="0:45"
                  className="bg-white border border-[#670626]/30 px-3 py-2 text-xs w-24 font-mono-tabular"
                />
                <button
                  type="submit"
                  className="flex-1 bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B]"
                >
                  Add Tutorial Video
                </button>
              </div>
            </form>
          </div>

          {/* FAQs */}
          <div className="bg-[#FFF5F7] border border-[#670626]/25 p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">FAQs</h2>
            <div className="divide-y divide-[#670626]/15">
              {faqs.map((f) => (
                <div key={f.id} className="py-3 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{f.question}</p>
                    <p className="text-xs text-[#4E0A20] mt-0.5">{f.answer}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await authFetch(`/api/admin/faqs/${f.id}`, { method: 'DELETE' });
                      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                    }}
                    className="text-xs text-red-800 underline shrink-0"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await authFetch('/api/admin/faqs', {
                  method: 'POST',
                  body: JSON.stringify({ question: faqQ, answer: faqA, category: faqCat }),
                });
                setFaqQ('');
                setFaqA('');
                await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
              }}
              className="space-y-3 pt-3 border-t border-[#670626]/20"
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={faqQ}
                  onChange={(e) => setFaqQ(e.target.value)}
                  placeholder="Question"
                  className="flex-1 bg-white border border-[#670626]/30 px-3 py-2 text-xs"
                />
                <select
                  value={faqCat}
                  onChange={(e) => setFaqCat(e.target.value)}
                  className="bg-white border border-[#670626]/30 px-3 py-2 text-xs"
                >
                  <option value="general">General</option>
                  <option value="application">Application</option>
                </select>
              </div>
              <textarea
                rows={2}
                required
                value={faqA}
                onChange={(e) => setFaqA(e.target.value)}
                placeholder="Answer"
                className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-xs"
              />
              <button type="submit" className="px-4 py-2 bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B]">
                Add FAQ
              </button>
            </form>
          </div>

          {/* Reviews Moderation */}
          <div className="bg-[#FFF5F7] border border-[#670626]/25 p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">
              Customer Reviews Moderation ({reviews.length})
            </h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-[#7A1F3C]">No customer reviews submitted yet.</p>
            ) : (
              <div className="divide-y divide-[#670626]/15">
                {reviews.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">
                        {r.customerName} ({r.rating}/5)
                      </p>
                      <p className="text-xs text-[#4E0A20]">{r.comment}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/reviews/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isPublished: !r.isPublished }),
                          });
                          await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                        }}
                        className="px-3 py-1 bg-white border border-[#670626]/30 text-xs"
                      >
                        {r.isPublished ? 'Hide' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                          await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                        }}
                        className="text-xs text-red-800 underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SETTINGS, PROMOS & MESSAGES */}
      {tab === 'settings' && (
        <div className="space-y-8">
          {settings && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-[#FFF5F7] border border-[#670626]/25 p-6 space-y-4"
            >
              <h2 className="font-display text-lg font-semibold border-b border-[#670626]/20 pb-3">
                General Store Settings
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    Instagram URL
                  </label>
                  <input
                    type="url"
                    value={settings.instagramUrl}
                    onChange={(e) =>
                      setSettings({ ...settings, instagramUrl: e.target.value })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    Contact Email
                  </label>
                  <input
                    type="email"
                    value={settings.contactEmail}
                    onChange={(e) =>
                      setSettings({ ...settings, contactEmail: e.target.value })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    WhatsApp Number (with country code)
                  </label>
                  <input
                    type="text"
                    value={settings.whatsappNumber}
                    onChange={(e) =>
                      setSettings({ ...settings, whatsappNumber: e.target.value })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    Shipping Fee (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.shippingFeeInr}
                    onChange={(e) =>
                      setSettings({ ...settings, shippingFeeInr: Number(e.target.value) })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#670626] mb-1">
                    Free Shipping Threshold (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settings.freeShippingThresholdInr}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        freeShippingThresholdInr: Number(e.target.value),
                      })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm font-mono-tabular"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B] cursor-pointer"
              >
                Save Store Settings
              </button>
            </form>
          )}

          {/* Discount Codes */}
          <div className="bg-[#FFF5F7] border border-[#670626]/25 p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">Discount Codes</h2>
            <div className="divide-y divide-[#670626]/15">
              {discounts.map((d) => (
                <div key={d.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div>
                    <span className="font-mono-tabular font-semibold">{d.code}</span>{' '}
                    <span className="text-[#4E0A20]">
                      ({d.type === 'percent' ? `${d.value}% off` : `₹${d.value} off`} · min ₹
                      {d.minOrderInr})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/discounts/${d.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ active: !d.active }),
                        });
                        await loadDashboard(orderQuery);
                      }}
                      className="px-3 py-1 bg-white border border-[#670626]/30 text-xs"
                    >
                      {d.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/discounts/${d.id}`, { method: 'DELETE' });
                        await loadDashboard(orderQuery);
                      }}
                      className="text-xs text-red-800 underline"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await authFetch('/api/admin/discounts', {
                  method: 'POST',
                  body: JSON.stringify({
                    code: discCode,
                    type: discType,
                    value: Number(discVal),
                    minOrderInr: Number(discMin),
                  }),
                });
                setDiscCode('');
                await loadDashboard(orderQuery);
              }}
              className="flex flex-wrap gap-2 pt-3 border-t border-[#670626]/20"
            >
              <input
                type="text"
                required
                value={discCode}
                onChange={(e) => setDiscCode(e.target.value)}
                placeholder="CODE"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs font-mono-tabular uppercase"
              />
              <select
                value={discType}
                onChange={(e) => setDiscType(e.target.value as 'percent' | 'flat')}
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs"
              >
                <option value="percent">Percent %</option>
                <option value="flat">Flat ₹</option>
              </select>
              <input
                type="number"
                value={discVal}
                onChange={(e) => setDiscVal(e.target.value)}
                placeholder="Value"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs w-24 font-mono-tabular"
              />
              <input
                type="number"
                value={discMin}
                onChange={(e) => setDiscMin(e.target.value)}
                placeholder="Min ₹"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs w-24 font-mono-tabular"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-4 py-2 bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Create Code
              </button>
            </form>
          </div>

          {/* Contact Messages */}
          <div className="bg-[#FFF5F7] border border-[#670626]/25 p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold">
              Support Messages ({messages.length})
            </h2>
            {messages.length === 0 ? (
              <p className="text-xs text-[#7A1F3C]">No support messages yet.</p>
            ) : (
              <div className="divide-y divide-[#670626]/15">
                {messages.map((m) => (
                  <div key={m.id} className="py-3 flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">
                        {m.name} · <span className="text-[#7A1F3C]">{m.email}</span>
                        {m.orderNumber ? ` · ${m.orderNumber}` : ''}
                      </p>
                      <p className="text-xs text-[#4E0A20] mt-1">{m.message}</p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await authFetch(`/api/admin/messages/${m.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({
                            status: m.status === 'open' ? 'resolved' : 'open',
                          }),
                        });
                        await loadDashboard(orderQuery);
                      }}
                      className="px-3 py-1 bg-white border border-[#670626]/30 text-xs shrink-0"
                    >
                      {m.status === 'open' ? 'Mark Resolved' : 'Resolved'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function OrderAdminRow({
  order,
  onSave,
}: {
  order: OrderRecord;
  onSave: (
    orderId: number,
    orderStatus: string,
    courierName: string,
    trackingNumber: string,
    trackingUrl: string,
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState(order.orderStatus);
  const [courier, setCourier] = useState(order.courierName || '');
  const [awb, setAwb] = useState(order.trackingNumber || '');
  const [url, setUrl] = useState(order.trackingUrl || '');
  const [saving, setSaving] = useState(false);

  return (
    <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#670626]/15 pb-3">
        <div>
          <p className="font-mono-tabular font-bold text-base">
            {order.orderNumber} · {formatInr(order.totalInr)}
          </p>
          <p className="text-xs text-[#4E0A20]">
            {order.customerName} · +91 {order.customerPhone} · {order.shippingAddress},{' '}
            {order.city}, {order.state} {order.pinCode}
          </p>
        </div>
        <div className="text-xs text-[#7A1F3C] font-medium">
          {order.paymentMethod} ({order.paymentStatus})
        </div>
      </div>

      <div className="text-xs text-[#4E0A20] space-y-2">
        {order.items.map((item, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {item.image && (
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-10 h-7 object-cover rounded border border-[#670626]/15 shrink-0 bg-[#FFDDE2]/40"
                />
              )}
              <div className="min-w-0">
                <p className="truncate font-medium text-[#670626]">
                  {item.name} ({item.variant}) × {item.quantity}
                </p>
                {item.customNote && (
                  <p className="text-[11px] text-[#7A1F3C] truncate">Note: {item.customNote}</p>
                )}
              </div>
            </div>
            {item.customImageUrl && (
              <a
                href={item.customImageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-semibold text-[#670626] underline whitespace-nowrap shrink-0"
              >
                Open Print File
              </a>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-xs text-[#670626]"
        >
          <option value="confirmed">Order Confirmed</option>
          <option value="processing">Processing</option>
          <option value="packed">Packed</option>
          <option value="shipped">Shipped</option>
          <option value="out_for_delivery">Out for Delivery</option>
          <option value="delivered">Delivered</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input
          type="text"
          value={courier}
          onChange={(e) => setCourier(e.target.value)}
          placeholder="Courier (e.g. Delhivery)"
          className="bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-xs text-[#670626]"
        />
        <input
          type="text"
          value={awb}
          onChange={(e) => setAwb(e.target.value)}
          placeholder="AWB Tracking Number"
          className="bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-xs font-mono-tabular text-[#670626]"
        />
        <div className="flex gap-2">
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Tracking URL (optional)"
            className="flex-1 bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-xs text-[#670626]"
          />
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              await onSave(order.id, status, courier, awb, url);
              setSaving(false);
            }}
            className="px-4 py-2 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B] cursor-pointer shrink-0"
          >
            {saving ? '...' : 'Update'}
          </button>
        </div>
      </div>
    </div>
  );
}
