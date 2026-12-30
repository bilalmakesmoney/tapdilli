import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeftRight,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Plus,
  Scissors,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  authFetch,
  clearAdminToken,
  getAdminToken,
  setAdminToken,
} from '../lib/adminAuth';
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
import { DualSkinStack } from '../components/DualSkinStack';
import { splitDualSkinSheetFile } from '../utils/sheetSplitter';

type AdminTab = 'products' | 'orders' | 'content' | 'settings';

interface BatchSheetDraft {
  id: string;
  name: string;
  categorySlug: string;
  frontDataUrl: string;
  backDataUrl: string;
}

export function AdminPage() {
  const { refreshStorefront } = useStore();
  const [adminEmail, setAdminEmail] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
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
  const [paymentGateway, setPaymentGateway] = useState<{
    configured: boolean;
    mode: 'live' | 'test' | 'unconfigured';
    webhookConfigured: boolean;
  } | null>(null);

  // Order search
  const [orderQuery, setOrderQuery] = useState('');

  // Product editor state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [pName, setPName] = useState('');
  const [pSubtitle, setPSubtitle] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCategory, setPCategory] = useState('anime');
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
  const [uploadingHeroImg, setUploadingHeroImg] = useState(false);
  const [batchSheets, setBatchSheets] = useState<BatchSheetDraft[]>([]);
  const [splittingBatch, setSplittingBatch] = useState(false);
  const [publishingBatch, setPublishingBatch] = useState(false);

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
      setPaymentGateway(data.paymentGateway || null);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  const fetchAuthConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth-config');
      if (res.ok) {
        const data = await res.json();
        setNeedsSetup(Boolean(data.needsSetup));
      }
    } catch {
      // Ignore auth-config fetch errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await fetchAuthConfig();
      const token = getAdminToken();
      if (!token) {
        if (active) {
          setAdminEmail(null);
          setIsAdmin(false);
          setAuthReady(true);
        }
        return;
      }

      try {
        const res = await authFetch('/api/admin/me');
        if (!res.ok) {
          clearAdminToken();
          if (active) {
            setAdminEmail(null);
            setIsAdmin(false);
          }
        } else {
          const me = await res.json();
          if (active) {
            setAdminEmail(me.email || null);
            setIsAdmin(true);
            await loadDashboard();
          }
        }
      } catch {
        clearAdminToken();
        if (active) {
          setAdminEmail(null);
          setIsAdmin(false);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    return () => {
      active = false;
    };
  }, [fetchAuthConfig, loadDashboard]);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (needsSetup) {
      if (passwordInput.length < 8) {
        setAuthError('Please choose a password of at least 8 characters.');
        return;
      }
      if (passwordInput !== confirmPasswordInput) {
        setAuthError('Passwords do not match.');
        return;
      }
    }

    setSigningIn(true);
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) {
        if (res.status === 409) {
          await fetchAuthConfig();
        }
        setAuthError(data.error || 'Admin sign-in failed.');
        return;
      }

      setAdminToken(data.token);
      const meRes = await authFetch('/api/admin/me');
      if (!meRes.ok) {
        clearAdminToken();
        const meErr = await meRes.json().catch(() => ({}));
        setAuthError(meErr.error || 'Unable to verify admin session.');
        return;
      }
      const me = await meRes.json();
      setAdminEmail(me.email || data.email);
      setNeedsSetup(false);
      setPasswordInput('');
      setConfirmPasswordInput('');
      setIsAdmin(true);
      await loadDashboard();
    } catch {
      setAuthError('Unable to reach admin authentication service.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    clearAdminToken();
    setAdminEmail(null);
    setIsAdmin(false);
    setPasswordInput('');
    setConfirmPasswordInput('');
    await fetchAuthConfig();
  };

  const resetProductForm = () => {
    setEditingId(null);
    setPName('');
    setPSubtitle('');
    setPDesc('');
    setPCategory(categories[0]?.slug || 'anime');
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

  const handleImageFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    slot?: 'front' | 'back',
  ) => {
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
      setPImages((prev) => {
        if (!slot) {
          return mergeUploadedProductImage(prev, data.url);
        }
        const current = parseImageUrlsInput(prev);
        if (slot === 'front') {
          const rest = current.slice(1).filter((u) => u !== data.url);
          return [data.url, ...rest].join(', ');
        }
        const front = current[0] || data.url;
        const extra = current.slice(2).filter((u) => u !== data.url);
        return [front, data.url, ...extra].join(', ');
      });
      setFeedback(
        slot === 'front'
          ? 'Front skin uploaded.'
          : slot === 'back'
            ? 'Back skin uploaded.'
            : 'Image uploaded and added to product.',
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingImg(false);
    }
  };

  const uploadCroppedDataUrl = async (dataUrl: string): Promise<string> => {
    const res = await authFetch('/api/admin/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed.');
    return String(data.url);
  };

  const handleDualSheetUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingImg(true);
    try {
      const split = await splitDualSkinSheetFile(file);
      const [frontUrl, backUrl] = await Promise.all([
        uploadCroppedDataUrl(split.frontDataUrl),
        uploadCroppedDataUrl(split.backDataUrl),
      ]);
      setPImages(`${frontUrl}, ${backUrl}`);
      if (!pName.trim()) {
        const cleaned = file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase())
          .trim();
        if (cleaned) setPName(cleaned);
      }
      setFeedback('Split 2-in-1 sheet into Front & Back skins and uploaded both.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to split sheet.');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleBatchSheetsSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setSplittingBatch(true);
    try {
      const defaultCat = categories.find((c) => c.slug === 'anime')?.slug || categories[0]?.slug || 'anime';
      const drafts: BatchSheetDraft[] = [];
      for (const file of files) {
        const split = await splitDualSkinSheetFile(file);
        const derivedName =
          file.name
            .replace(/\.[^.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .replace(/\s+/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase())
            .trim() || 'Metro Skin';
        drafts.push({
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: derivedName,
          categorySlug: defaultCat,
          frontDataUrl: split.frontDataUrl,
          backDataUrl: split.backDataUrl,
        });
      }
      setBatchSheets((prev) => [...prev, ...drafts]);
      setFeedback(`Split ${drafts.length} dual-skin sheet(s) into Front & Back pairs ready to publish.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to split selected sheets.');
    } finally {
      setSplittingBatch(false);
    }
  };

  const handlePublishBatchSheets = async () => {
    if (batchSheets.length === 0) return;
    setPublishingBatch(true);
    let publishedCount = 0;
    try {
      for (const item of batchSheets) {
        const [frontUrl, backUrl] = await Promise.all([
          uploadCroppedDataUrl(item.frontDataUrl),
          uploadCroppedDataUrl(item.backDataUrl),
        ]);
        const res = await authFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify({
            name: item.name.trim() || 'Metro Skin',
            subtitle: 'Front + Back Matched Skin Pair',
            description:
              'Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive.',
            categorySlug: item.categorySlug || 'anime',
            priceInr: 99,
            originalPriceInr: null,
            inventory: 50,
            badge: 'New Arrival',
            variants: ['2-Skin Set (Full Cover)', '2-Skin Set (Half Chip)'],
            images: [frontUrl, backUrl],
            backPreviewImage: backUrl,
            isTrending: true,
            isBestseller: false,
            isNewArrival: true,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || `Failed to publish ${item.name}`);
        }
        publishedCount++;
      }
      setBatchSheets([]);
      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
      setFeedback(`Uploaded & published ${publishedCount} dual-skin product(s) at ₹99.`);
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? `${err.message} (${publishedCount} published)`
          : 'Batch publish failed.',
      );
    } finally {
      setPublishingBatch(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const parsedImages = parseImageUrlsInput(pImages);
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
      images: parsedImages,
      backPreviewImage: parsedImages[1] || null,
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
      setProducts((prev) => prev.filter((p) => p.id !== id));
      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
      setFeedback('Product deleted.');
    } else {
      const data = await res.json().catch(() => ({}));
      setFeedback(data.error || 'Could not delete product.');
    }
  };

  const handleUpdateOrder = async (
    orderId: number,
    orderStatus: string,
    courierName: string,
    trackingNumber: string,
    trackingUrl: string,
    paymentStatus?: string,
  ) => {
    const res = await authFetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify({
        orderStatus,
        courierName,
        trackingNumber,
        trackingUrl,
        ...(paymentStatus ? { paymentStatus } : {}),
      }),
    });
    if (res.ok) {
      await loadDashboard(orderQuery);
      setFeedback(
        paymentStatus === 'paid'
          ? 'Payment marked verified & order confirmed.'
          : paymentStatus === 'rejected'
            ? 'Payment marked as not received.'
            : 'Order tracking updated.',
      );
    }
  };

  const saveSettingsPayload = async (nextSettings: SiteSettings, successMsg: string) => {
    const res = await authFetch('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(nextSettings),
    });
    if (res.ok) {
      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
      setFeedback(successMsg);
    } else {
      const data = await res.json().catch(() => ({}));
      setFeedback(data.error || 'Could not update settings.');
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    await saveSettingsPayload(settings, 'Storefront settings saved.');
  };

  const DEFAULT_HERO_IMAGE_URL =
    '/src/assets/images/hero_blush_oxblood_skins_1797073352904.jpg';

  const handleHeroImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !settings) return;
    setUploadingHeroImg(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
      });
      const uploadedUrl = await uploadCroppedDataUrl(dataUrl);
      const updatedSettings: SiteSettings = { ...settings, heroImageUrl: uploadedUrl };
      setSettings(updatedSettings);
      await saveSettingsPayload(updatedSettings, 'Homepage hero image uploaded and published.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to upload homepage image.');
    } finally {
      setUploadingHeroImg(false);
    }
  };

  const handleResetHeroImage = async () => {
    if (!settings) return;
    const updatedSettings: SiteSettings = {
      ...settings,
      heroImageUrl: DEFAULT_HERO_IMAGE_URL,
    };
    setSettings(updatedSettings);
    await saveSettingsPayload(updatedSettings, 'Homepage hero image reset to default.');
  };

  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center text-sm text-[#670626]">
        Verifying admin session...
      </div>
    );
  }

  if (!adminEmail || !isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-[#670626]">
        <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-8 space-y-5">
          <div className="text-center space-y-2">
            <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
              Protected Workspace
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight">
              TAPDILLI Admin Dashboard
            </h1>
            <p className="text-sm text-[#4E0A20]">
              {needsSetup
                ? 'Set your admin password using the authorized owner email to unlock store management.'
                : 'Sign in with your authorized admin email and password to manage metro skins, orders, content, and settings.'}
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-300 text-xs text-red-900">
              {authError}
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium text-[#670626] mb-1"
              >
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="username"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="owner@example.com"
                className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#670626] mb-1"
              >
                {needsSetup ? 'Create Admin Password' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={needsSetup ? 8 : undefined}
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder={needsSetup ? 'Minimum 8 characters' : 'Enter admin password'}
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2.5 pr-10 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A1F3C] hover:text-[#670626] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-medium text-[#670626] mb-1"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-password-confirm"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full bg-white border border-[#670626]/25 rounded-lg px-3 py-2.5 text-sm text-[#670626] focus:outline-none focus:border-[#670626]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#670626] text-[#FFF5F7] text-sm font-medium hover:bg-[#4B041B] transition-colors cursor-pointer disabled:opacity-60"
            >
              {needsSetup ? (
                <KeyRound className="w-4 h-4" aria-hidden="true" />
              ) : (
                <LogIn className="w-4 h-4" aria-hidden="true" />
              )}
              <span>
                {signingIn
                  ? needsSetup
                    ? 'Setting up...'
                    : 'Signing in...'
                  : needsSetup
                    ? 'Set Admin Password & Enter'
                    : 'Sign In to Dashboard'}
              </span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8 text-[#670626]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#670626]/15 pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-[#7A1F3C] font-semibold">
            Store Management · {adminEmail}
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
      <div className="flex sm:flex-wrap gap-2 overflow-x-auto border-b border-[#670626]/15 pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
            className={`px-4 py-2 rounded-full text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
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
            className="lg:col-span-5 bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-6 space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto"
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
                  Front & Back Skin URLs (1st = Front Skin, 2nd = Back Skin)
                </label>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#670626]/30 text-xs font-medium cursor-pointer hover:border-[#670626]">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload Front Skin'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleImageFileUpload(e, 'front')}
                      className="sr-only"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#670626]/30 text-xs font-medium cursor-pointer hover:border-[#670626]">
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{uploadingImg ? 'Uploading...' : 'Upload Back Skin'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => handleImageFileUpload(e, 'back')}
                      className="sr-only"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-medium cursor-pointer hover:bg-[#4B041B]">
                    <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{uploadingImg ? 'Splitting...' : 'Split 2-in-1 Sheet'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleDualSheetUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
                <textarea
                  rows={2}
                  value={pImages}
                  onChange={(e) => setPImages(e.target.value)}
                  placeholder="/uploads/front-skin.jpg, /uploads/back-skin.jpg"
                  className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-xs font-mono-tabular text-[#670626]"
                />
                {parseImageUrlsInput(pImages).length > 0 && (
                  <div className="space-y-2.5">
                    {parseImageUrlsInput(pImages).length >= 2 && (
                      <div className="bg-white border border-[#670626]/20 rounded-xl p-2">
                        <p className="text-[11px] font-medium text-[#7A1F3C] mb-1.5">
                          Product Card Dual Preview
                        </p>
                        <div className="aspect-[4/3] max-w-[260px] rounded-lg overflow-hidden">
                          <DualSkinStack
                            frontSrc={parseImageUrlsInput(pImages)[0] || ''}
                            backSrc={parseImageUrlsInput(pImages)[1] || ''}
                            alt={pName || 'Skin pair preview'}
                            hoverFan={false}
                          />
                        </div>
                      </div>
                    )}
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
                              <span className="font-semibold text-[#670626]">Front Skin</span>
                            ) : idx === 1 ? (
                              <span className="font-semibold text-[#7A1F3C]">Back Skin</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setPImages((prev) => promoteProductImageToPrimary(prev, idx))
                                }
                                className="text-[#670626] hover:underline font-medium cursor-pointer"
                              >
                                Make Front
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
                  </div>
                )}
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
            {/* Batch 2-in-1 Dual Sheet Splitter */}
            <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold">
                    Batch Split & Upload 2-Skin Sheets
                  </h3>
                  <p className="text-xs text-[#4E0A20]">
                    Select one or more vertical 2-skin sheets—top & bottom skins are cropped cleanly and published as ₹99 Front + Back sets.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-medium cursor-pointer hover:bg-[#4B041B] shrink-0 self-start">
                  <Scissors className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{splittingBatch ? 'Splitting...' : 'Select Dual Sheets'}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleBatchSheetsSelect}
                    className="sr-only"
                  />
                </label>
              </div>

              {batchSheets.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[#670626]/15">
                  {batchSheets.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white border border-[#670626]/20 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3"
                    >
                      <div className="w-28 aspect-[4/3] rounded-lg overflow-hidden shrink-0 bg-[#FFDDE2]/30">
                        <DualSkinStack
                          frontSrc={item.frontDataUrl}
                          backSrc={item.backDataUrl}
                          alt={item.name}
                          hoverFan={false}
                        />
                      </div>
                      <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) =>
                            setBatchSheets((prev) =>
                              prev.map((d) =>
                                d.id === item.id ? { ...d, name: e.target.value } : d,
                              ),
                            )
                          }
                          placeholder="Skin Pair Name"
                          className="bg-white border border-[#670626]/25 rounded-lg px-2.5 py-1.5 text-xs text-[#670626]"
                        />
                        <select
                          value={item.categorySlug}
                          onChange={(e) =>
                            setBatchSheets((prev) =>
                              prev.map((d) =>
                                d.id === item.id ? { ...d, categorySlug: e.target.value } : d,
                              ),
                            )
                          }
                          className="bg-white border border-[#670626]/25 rounded-lg px-2.5 py-1.5 text-xs text-[#670626]"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.slug}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setBatchSheets((prev) =>
                              prev.map((d) =>
                                d.id === item.id
                                  ? {
                                      ...d,
                                      frontDataUrl: d.backDataUrl,
                                      backDataUrl: d.frontDataUrl,
                                    }
                                  : d,
                              ),
                            )
                          }
                          title="Swap Front and Back"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#FFF5F7] border border-[#670626]/20 text-[11px] font-medium hover:border-[#670626] cursor-pointer"
                        >
                          <ArrowLeftRight className="w-3 h-3" aria-hidden="true" />
                          <span>Swap</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setBatchSheets((prev) => prev.filter((d) => d.id !== item.id))
                          }
                          className="text-xs text-[#7A1F3C] hover:text-red-800 cursor-pointer px-1.5"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-end gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => setBatchSheets([])}
                      className="text-xs underline text-[#7A1F3C] cursor-pointer"
                    >
                      Clear Queue
                    </button>
                    <button
                      type="button"
                      disabled={publishingBatch}
                      onClick={handlePublishBatchSheets}
                      className="px-5 py-2 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B] cursor-pointer disabled:opacity-60"
                    >
                      {publishingBatch
                        ? 'Uploading & Publishing...'
                        : `Publish ${batchSheets.length} Pair${batchSheets.length > 1 ? 's' : ''} (₹99 each)`}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl overflow-hidden divide-y divide-[#670626]/15">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-20 h-14 rounded-lg border border-[#670626]/15 shrink-0 bg-[#FFDDE2]/40 overflow-hidden">
                      {prod.images.length >= 2 ? (
                        <DualSkinStack
                          frontSrc={prod.images[0] || ''}
                          backSrc={prod.images[1] || ''}
                          alt={prod.name}
                          hoverFan={false}
                          showLabels={false}
                        />
                      ) : (
                        <SkinArtworkMedia
                          src={prod.images[0] || ''}
                          alt={prod.name}
                          compact
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold truncate">{prod.name}</p>
                      <p className="text-xs text-[#7A1F3C] break-words">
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
            className="flex flex-col sm:flex-row gap-2 max-w-md"
          >
            <input
              type="search"
              value={orderQuery}
              onChange={(e) => setOrderQuery(e.target.value)}
              placeholder="Search Order ID, customer name, or phone..."
              className="flex-1 min-w-0 bg-[#FFF5F7] border border-[#670626]/30 px-3.5 py-2 text-sm text-[#670626]"
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#670626] text-[#FFF5F7] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#4B041B] shrink-0"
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
                    Hero Subheading
                  </label>
                  <input
                    type="text"
                    value={settings.heroSubheading}
                    onChange={(e) =>
                      setSettings({ ...settings, heroSubheading: e.target.value })
                    }
                    className="w-full bg-white border border-[#670626]/30 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 bg-white border border-[#670626]/20 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#670626]">
                        Homepage Hero Image
                      </p>
                      <p className="text-[11px] text-[#7A1F3C]">
                        Upload a PNG, JPEG, or WebP photo (max 4 MB) or paste an image URL below.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B] cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {uploadingHeroImg ? 'Uploading...' : 'Replace Hero Image'}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          disabled={uploadingHeroImg}
                          onChange={handleHeroImageUpload}
                          className="sr-only"
                        />
                      </label>
                      {settings.heroImageUrl !== DEFAULT_HERO_IMAGE_URL && (
                        <button
                          type="button"
                          onClick={handleResetHeroImage}
                          className="px-3 py-2 rounded-full border border-[#670626]/30 bg-[#FFF5F7] text-xs font-medium text-[#670626] hover:border-[#670626] cursor-pointer"
                        >
                          Reset to Default
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-5 aspect-[4/3] rounded-xl overflow-hidden border border-[#670626]/15 bg-[#FFDDE2]/45">
                      <img
                        src={settings.heroImageUrl || DEFAULT_HERO_IMAGE_URL}
                        alt="Homepage Hero Preview"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="md:col-span-7 space-y-2">
                      <label className="block text-xs font-medium text-[#670626]">
                        Hero Image URL
                      </label>
                      <input
                        type="text"
                        value={settings.heroImageUrl}
                        onChange={(e) =>
                          setSettings({ ...settings, heroImageUrl: e.target.value })
                        }
                        placeholder="/uploads/... or https://..."
                        className="w-full bg-[#FFF5F7]/40 border border-[#670626]/30 rounded-lg px-3 py-2 text-xs font-mono-tabular text-[#670626]"
                      />
                      <p className="text-[11px] text-[#4E0A20]">
                        Uploading an image automatically publishes it to the live homepage right away. If you edit the URL text manually, click &ldquo;Save Homepage Hero &amp; Banner&rdquo; below.
                      </p>
                    </div>
                  </div>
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
                <div key={v.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{v.title}</p>
                    <p className="text-xs text-[#7A1F3C] font-mono-tabular break-all">{v.videoUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await authFetch(`/api/admin/videos/${v.id}`, { method: 'DELETE' });
                      await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                    }}
                    className="text-xs text-red-800 underline self-start sm:self-center shrink-0"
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
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  required
                  value={faqQ}
                  onChange={(e) => setFaqQ(e.target.value)}
                  placeholder="Question"
                  className="flex-1 min-w-0 bg-white border border-[#670626]/30 px-3 py-2 text-xs"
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
                  <div key={r.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      {r.imageUrl && (
                        <img
                          src={r.imageUrl}
                          alt={`Review for ${r.productName || r.customerName}`}
                          className="w-12 h-14 object-contain bg-[#110408] rounded border border-[#670626]/20 shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {r.customerName} ({r.rating}/5)
                          {r.productName ? ` · ${r.productName}` : ''}
                        </p>
                        <p className="text-xs text-[#4E0A20] line-clamp-2">{r.comment}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/reviews/${r.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isPublished: !r.isPublished }),
                          });
                          await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                        }}
                        className="px-3 py-1.5 bg-white border border-[#670626]/30 text-xs"
                      >
                        {r.isPublished ? 'Hide' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await authFetch(`/api/admin/reviews/${r.id}`, { method: 'DELETE' });
                          await Promise.all([loadDashboard(orderQuery), refreshStorefront()]);
                        }}
                        className="px-2 py-1.5 text-xs text-red-800 underline"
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
          {paymentGateway && (
            <div className="bg-[#FFF5F7] border border-[#670626]/25 p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold border-b border-[#670626]/20 pb-3">
                Razorpay Production Status
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="bg-white border border-[#670626]/15 p-4 rounded-xl">
                  <p className="text-xs uppercase tracking-wider text-[#7A1F3C] font-semibold">
                    Gateway Mode
                  </p>
                  <p
                    className={`mt-1 font-semibold ${
                      paymentGateway.mode === 'live'
                        ? 'text-emerald-800'
                        : paymentGateway.mode === 'test'
                          ? 'text-amber-800'
                          : 'text-red-800'
                    }`}
                  >
                    {paymentGateway.mode === 'live'
                      ? 'Live Mode (Real Payments Enabled)'
                      : paymentGateway.mode === 'test'
                        ? 'Test Mode (Simulated Payments Only)'
                        : 'Unconfigured (Sandbox Preview)'}
                  </p>
                </div>
                <div className="bg-white border border-[#670626]/15 p-4 rounded-xl">
                  <p className="text-xs uppercase tracking-wider text-[#7A1F3C] font-semibold">
                    Webhook Verification
                  </p>
                  <p
                    className={`mt-1 font-semibold ${
                      paymentGateway.webhookConfigured ? 'text-emerald-800' : 'text-amber-800'
                    }`}
                  >
                    {paymentGateway.webhookConfigured
                      ? 'Configured (/api/webhooks/razorpay)'
                      : 'Missing RAZORPAY_WEBHOOK_SECRET'}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#7A1F3C]">
                Manage live keys strictly in AI Studio Settings → Secrets: <span className="font-mono-tabular">RAZORPAY_KEY_ID</span>, <span className="font-mono-tabular">RAZORPAY_KEY_SECRET</span>, and <span className="font-mono-tabular">RAZORPAY_WEBHOOK_SECRET</span>.
              </p>
            </div>
          )}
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
                    Delhi Base Shipping Fee (₹) · NCR ₹69 · Other States ₹99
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
              className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 pt-3 border-t border-[#670626]/20"
            >
              <input
                type="text"
                required
                value={discCode}
                onChange={(e) => setDiscCode(e.target.value)}
                placeholder="CODE"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs font-mono-tabular uppercase min-w-0"
              />
              <select
                value={discType}
                onChange={(e) => setDiscType(e.target.value as 'percent' | 'flat')}
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs min-w-0"
              >
                <option value="percent">Percent %</option>
                <option value="flat">Flat ₹</option>
              </select>
              <input
                type="number"
                value={discVal}
                onChange={(e) => setDiscVal(e.target.value)}
                placeholder="Value"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs w-full sm:w-24 font-mono-tabular min-w-0"
              />
              <input
                type="number"
                value={discMin}
                onChange={(e) => setDiscMin(e.target.value)}
                placeholder="Min ₹"
                className="bg-white border border-[#670626]/30 px-3 py-2 text-xs w-full sm:w-24 font-mono-tabular min-w-0"
              />
              <button
                type="submit"
                className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1 px-4 py-2 bg-[#670626] text-[#FFF5F7] text-xs font-medium hover:bg-[#4B041B]"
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
                  <div key={m.id} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium break-words">
                        {m.name} · <span className="text-[#7A1F3C] break-all">{m.email}</span>
                        {m.orderNumber ? ` · ${m.orderNumber}` : ''}
                      </p>
                      <p className="text-xs text-[#4E0A20] mt-1 break-words">{m.message}</p>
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
                      className="px-3 py-1 bg-white border border-[#670626]/30 text-xs shrink-0 self-start"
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
    paymentStatus?: string,
  ) => Promise<void>;
}) {
  const [status, setStatus] = useState(order.orderStatus);
  const [courier, setCourier] = useState(order.courierName || '');
  const [awb, setAwb] = useState(order.trackingNumber || '');
  const [url, setUrl] = useState(order.trackingUrl || '');
  const [saving, setSaving] = useState(false);

  const isPendingPayment = order.paymentStatus === 'pending_verification';

  return (
    <div className="bg-[#FFF5F7] border border-[#670626]/15 rounded-2xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-[#670626]/15 pb-3">
        <div className="min-w-0">
          <p className="font-mono-tabular font-bold text-base">
            {order.orderNumber} · {formatInr(order.totalInr)}
          </p>
          <p className="text-xs text-[#4E0A20] break-words">
            {order.customerName} · +91 {order.customerPhone} · {order.shippingAddress},{' '}
            {order.city}, {order.state} {order.pinCode}
          </p>
          {order.razorpayPaymentId && (
            <p className="text-xs font-mono-tabular font-semibold text-[#670626] mt-1 break-all">
              UTR / Ref: {order.razorpayPaymentId}
            </p>
          )}
        </div>
        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <span
            className={`text-xs font-semibold ${
              isPendingPayment
                ? 'text-amber-900'
                : order.paymentStatus === 'rejected'
                  ? 'text-red-800'
                  : 'text-emerald-900'
            }`}
          >
            {order.paymentMethod} ·{' '}
            {isPendingPayment
              ? 'Pending Verification'
              : order.paymentStatus === 'rejected'
                ? 'Not Received'
                : 'Paid'}
          </span>
          {isPendingPayment && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  setStatus('confirmed');
                  await onSave(order.id, 'confirmed', courier, awb, url, 'paid');
                  setSaving(false);
                }}
                className="px-3 py-1.5 rounded-full bg-emerald-800 text-white text-[11px] font-medium hover:bg-emerald-900 cursor-pointer"
              >
                Verify Payment
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  setSaving(true);
                  setStatus('cancelled');
                  await onSave(order.id, 'cancelled', courier, awb, url, 'rejected');
                  setSaving(false);
                }}
                className="px-3 py-1.5 rounded-full bg-white border border-red-300 text-red-800 text-[11px] font-medium hover:bg-red-50 cursor-pointer"
              >
                Reject
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="text-xs text-[#4E0A20] space-y-2">
        {order.items.map((item, i) => (
          <div key={i} className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {item.image && (
                <div className="relative w-10 h-7 shrink-0">
                  <img
                    src={item.image}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded border border-[#670626]/15 bg-[#FFDDE2]/40"
                  />
                  {item.customBackImageUrl && (
                    <img
                      src={item.customBackImageUrl}
                      alt={`${item.name} back`}
                      referrerPolicy="no-referrer"
                      className="w-5 h-3.5 object-cover rounded border border-[#670626]/30 bg-[#1D060D] absolute -bottom-1 -right-1 shadow-sm"
                    />
                  )}
                </div>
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
            {(item.customImageUrl || item.customBackImageUrl) && (
              <div className="flex items-center gap-2.5 shrink-0">
                {item.customImageUrl && (
                  <a
                    href={item.customImageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-semibold text-[#670626] underline whitespace-nowrap"
                  >
                    {item.customBackImageUrl ? 'Front Print File' : 'Open Print File'}
                  </a>
                )}
                {item.customBackImageUrl && (
                  <a
                    href={item.customBackImageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-semibold text-[#670626] underline whitespace-nowrap"
                  >
                    Back Print File
                  </a>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-xs text-[#670626]"
        >
          <option value="pending">Pending Verification</option>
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
            className="flex-1 min-w-0 bg-white border border-[#670626]/25 rounded-lg px-3 py-2 text-xs text-[#670626]"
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
