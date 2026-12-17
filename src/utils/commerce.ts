export interface CartLineInput {
  priceInr: number;
  quantity: number;
}

export interface DiscountRule {
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrderInr: number;
  active: boolean;
}

export interface CartTotals {
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  freeShippingRemainingInr: number;
  discountAppliedCode: string | null;
  discountMessage: string | null;
}

export function calculateCartTotals(
  items: CartLineInput[],
  shippingFeeInr: number,
  freeShippingThresholdInr: number,
  discount?: DiscountRule | null,
): CartTotals {
  const subtotalInr = items.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(item.quantity));
    const price = Math.max(0, Math.round(item.priceInr));
    return sum + qty * price;
  }, 0);

  if (subtotalInr === 0) {
    return {
      subtotalInr: 0,
      discountInr: 0,
      shippingInr: 0,
      totalInr: 0,
      freeShippingRemainingInr: freeShippingThresholdInr,
      discountAppliedCode: null,
      discountMessage: null,
    };
  }

  let discountInr = 0;
  let discountAppliedCode: string | null = null;
  let discountMessage: string | null = null;

  if (discount) {
    if (!discount.active) {
      discountMessage = 'This discount code is no longer active.';
    } else if (subtotalInr < discount.minOrderInr) {
      discountMessage = `Minimum order of ₹${discount.minOrderInr} required for ${discount.code}.`;
    } else {
      if (discount.type === 'percent') {
        discountInr = Math.round((subtotalInr * discount.value) / 100);
      } else {
        discountInr = discount.value;
      }
      discountInr = Math.min(subtotalInr, Math.max(0, discountInr));
      discountAppliedCode = discount.code;
      discountMessage = `Applied ${discount.code} (-₹${discountInr})`;
    }
  }

  const netMerchandiseInr = Math.max(0, subtotalInr - discountInr);
  const qualifiesForFreeShipping =
    freeShippingThresholdInr <= 0 || netMerchandiseInr >= freeShippingThresholdInr;
  const shippingInr = qualifiesForFreeShipping ? 0 : Math.max(0, shippingFeeInr);
  const freeShippingRemainingInr = qualifiesForFreeShipping
    ? 0
    : Math.max(0, freeShippingThresholdInr - netMerchandiseInr);

  return {
    subtotalInr,
    discountInr,
    shippingInr,
    totalInr: netMerchandiseInr + shippingInr,
    freeShippingRemainingInr,
    discountAppliedCode,
    discountMessage,
  };
}

export type ShippingZone = 'delhi' | 'delhi_ncr' | 'other_states';

export const SHIPPING_RATES_INR: Record<ShippingZone, number> = {
  delhi: 49,
  delhi_ncr: 69,
  other_states: 99,
};

export const SHIPPING_ZONE_OPTIONS: ReadonlyArray<{
  id: ShippingZone;
  label: string;
  description: string;
  rateInr: number;
}> = [
  {
    id: 'delhi',
    label: 'Delhi',
    description: 'New Delhi & all 110xxx PINs',
    rateInr: SHIPPING_RATES_INR.delhi,
  },
  {
    id: 'delhi_ncr',
    label: 'Delhi NCR',
    description: 'Noida, Gurugram, Faridabad, Ghaziabad',
    rateInr: SHIPPING_RATES_INR.delhi_ncr,
  },
  {
    id: 'other_states',
    label: 'Other States',
    description: 'Rest of India',
    rateInr: SHIPPING_RATES_INR.other_states,
  },
];

const NCR_CITY_PATTERN =
  /\b(noida|greater\s+noida|gurugram|gurgaon|faridabad|ghaziabad|sahibabad|indirapuram|vaishali|vasundhara|kaushambi|manesar|bahadurgarh|sonipat|kundli|ballabgarh|bhiwadi|dadri|delhi\s*ncr|ncr)\b/i;

const NCR_STATES = new Set(['haryana', 'uttar pradesh', 'rajasthan', 'delhi ncr']);

function isDelhiNcrPin(pin: string): boolean {
  if (!/^\d{6}$/.test(pin)) return false;
  return (
    pin.startsWith('2013') || // Noida / Greater Noida
    pin.startsWith('2010') || // Ghaziabad
    pin.startsWith('2012') || // Modinagar / Muradnagar NCR
    pin.startsWith('122') || // Gurugram / Manesar
    pin.startsWith('121') || // Faridabad / Palwal
    pin.startsWith('1245') || // Bahadurgarh
    pin.startsWith('1310') || // Sonipat / Kundli
    pin === '301019' // Bhiwadi
  );
}

export function inferShippingZone(input: {
  shippingZone?: string | null;
  state?: string | null;
  city?: string | null;
  pinCode?: string | null;
}): ShippingZone {
  const st = (input.state ?? '').trim().toLowerCase();
  const ct = (input.city ?? '').trim().toLowerCase();
  const pin = (input.pinCode ?? '').trim();
  const requested = (input.shippingZone ?? '').trim() as ShippingZone;

  // Explicit Delhi check first (PIN 110xxx or Delhi state/city)
  if (/^110\d{3}$/.test(pin)) {
    return 'delhi';
  }
  if (isDelhiNcrPin(pin) || NCR_CITY_PATTERN.test(ct) || st === 'delhi ncr') {
    return 'delhi_ncr';
  }
  if (
    st === 'delhi' ||
    st === 'new delhi' ||
    st === 'nct of delhi' ||
    /^(new\s+)?delhi$/.test(ct)
  ) {
    return 'delhi';
  }

  if (requested === 'delhi_ncr' && (!st || NCR_STATES.has(st))) {
    return 'delhi_ncr';
  }
  if (requested === 'other_states') {
    return 'other_states';
  }

  return 'other_states';
}

export function getShippingFeeForZone(
  zone: ShippingZone,
  delhiFeeOverride?: number | null,
): number {
  if (zone === 'delhi') {
    return typeof delhiFeeOverride === 'number' &&
      Number.isFinite(delhiFeeOverride) &&
      delhiFeeOverride >= 0
      ? Math.round(delhiFeeOverride)
      : SHIPPING_RATES_INR.delhi;
  }
  return SHIPPING_RATES_INR[zone];
}

export function getShippingZoneLabel(zone: ShippingZone): string {
  return SHIPPING_ZONE_OPTIONS.find((opt) => opt.id === zone)?.label ?? 'Other States';
}

export interface CheckoutFormInput {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  city: string;
  state: string;
  pinCode: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  normalizedPhone: string;
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function validateIndianCheckoutForm(
  input: CheckoutFormInput,
): CheckoutValidationResult {
  const errors: Record<string, string> = {};
  const name = input.customerName.trim();
  const normalizedPhone = normalizeIndianPhone(input.customerPhone.trim());
  const email = (input.customerEmail ?? '').trim();
  const address = input.shippingAddress.trim();
  const city = input.city.trim();
  const state = input.state.trim();
  const pinCode = input.pinCode.trim();

  if (name.length < 2) {
    errors.customerName = 'Enter your full name.';
  }
  if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
    errors.customerPhone = 'Enter a valid 10-digit Indian mobile number.';
  }
  if (email.length > 0 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.customerEmail = 'Enter a valid email address.';
  }
  if (address.length < 8) {
    errors.shippingAddress = 'Enter your complete street address / house number.';
  }
  if (city.length < 2) {
    errors.city = 'Enter your city.';
  }
  if (state.length < 2) {
    errors.state = 'Select or enter your state.';
  }
  if (!/^[1-9]\d{5}$/.test(pinCode)) {
    errors.pinCode = 'Enter a valid 6-digit PIN code.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalizedPhone,
  };
}

export interface FilterableProduct {
  id: number;
  name: string;
  subtitle: string;
  categorySlug: string;
  priceInr: number;
  isTrending: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  popularityScore: number;
  createdAt?: string | Date | null;
}

export type SortOption = 'featured' | 'popularity' | 'price-asc' | 'price-desc' | 'newest';

export interface ProductFilterOptions {
  search?: string;
  category?: string;
  filterTag?: 'all' | 'bestsellers' | 'new-arrivals' | 'trending';
  sortBy?: SortOption;
}

export function filterAndSortProducts<T extends FilterableProduct>(
  items: T[],
  options: ProductFilterOptions,
): T[] {
  const query = (options.search ?? '').trim().toLowerCase();
  const category = (options.category ?? 'all').trim().toLowerCase();
  const filterTag = options.filterTag ?? 'all';
  const sortBy = options.sortBy ?? 'featured';

  const filtered = items.filter((item) => {
    if (category && category !== 'all' && item.categorySlug.toLowerCase() !== category) {
      return false;
    }
    if (filterTag === 'bestsellers' && !item.isBestseller) {
      return false;
    }
    if (filterTag === 'new-arrivals' && !item.isNewArrival) {
      return false;
    }
    if (filterTag === 'trending' && !item.isTrending) {
      return false;
    }
    if (query) {
      const hay = `${item.name} ${item.subtitle} ${item.categorySlug}`.toLowerCase();
      if (!hay.includes(query)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'price-asc':
        return a.priceInr - b.priceInr;
      case 'price-desc':
        return b.priceInr - a.priceInr;
      case 'popularity':
        return b.popularityScore - a.popularityScore;
      case 'newest': {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : a.id;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : b.id;
        return bTime - aTime;
      }
      case 'featured':
      default: {
        const aScore = (a.isTrending ? 1000 : 0) + (a.isBestseller ? 500 : 0) + a.popularityScore;
        const bScore = (b.isTrending ? 1000 : 0) + (b.isBestseller ? 500 : 0) + b.popularityScore;
        return bScore - aScore;
      }
    }
  });
}

export const ORDER_STATUS_SEQUENCE = [
  { key: 'confirmed', label: 'Order Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
] as const;

export type OrderTimelineState = 'completed' | 'current' | 'upcoming' | 'cancelled';

export interface OrderTimelineStep {
  key: string;
  label: string;
  state: OrderTimelineState;
}

export function getOrderTimelineSteps(status: string): OrderTimelineStep[] {
  if (status === 'cancelled') {
    return ORDER_STATUS_SEQUENCE.map((step, index) => ({
      key: step.key,
      label: step.label,
      state: index === 0 ? 'cancelled' : 'upcoming',
    }));
  }

  const currentIdx = ORDER_STATUS_SEQUENCE.findIndex((s) => s.key === status);
  const resolvedIdx = currentIdx === -1 ? 0 : currentIdx;

  return ORDER_STATUS_SEQUENCE.map((step, idx) => ({
    key: step.key,
    label: step.label,
    state: idx < resolvedIdx ? 'completed' : idx === resolvedIdx ? 'current' : 'upcoming',
  }));
}

export function sanitizeSafeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function toYouTubeEmbedUrl(raw: string): string | null {
  const safe = sanitizeSafeUrl(raw);
  if (!safe) return null;
  try {
    const u = new URL(safe);
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/embed/')) return safe;
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}`;
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '');
      if (id) return `https://www.youtube.com/embed/${id}`;
    }
    if (u.hostname.includes('vimeo.com')) {
      const id = u.pathname.replace(/^\//, '');
      if (id) return `https://player.vimeo.com/video/${id}`;
    }
  } catch {
    return null;
  }
  return null;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export const CUSTOM_SKIN_PRICE_INR = 99;

export function isValidCustomUploadUrl(raw: string): boolean {
  const trimmed = raw.trim();
  return /^\/uploads\/custom_\d+_[a-f0-9]+\.(png|jpg|webp)$/.test(trimmed);
}

export function getCartItemKey(item: {
  productId: number;
  variant: string;
  customImageUrl?: string | null;
  customBackImageUrl?: string | null;
  customNote?: string | null;
}): string {
  if (item.customImageUrl) {
    return `custom::${item.customImageUrl}::${item.customBackImageUrl || ''}::${item.variant}::${item.customNote || ''}`;
  }
  return `${item.productId}::${item.variant}`;
}

export const SAMPLE_PRODUCT_PLACEHOLDER_URL =
  '/src/assets/images/skin_oxblood_monolith_1797073954816.jpg';

export function isRawSkinArtworkUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.startsWith('/uploads/');
}

export function parseImageUrlsInput(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function mergeUploadedProductImage(
  existingRaw: string,
  newUrl: string,
  placeholderUrl: string = SAMPLE_PRODUCT_PLACEHOLDER_URL,
): string {
  const trimmedNew = newUrl.trim();
  if (!trimmedNew) return existingRaw;

  const parsed = parseImageUrlsInput(existingRaw);
  const current =
    parsed.length === 1 && parsed[0] === placeholderUrl ? [] : parsed;

  if (current.includes(trimmedNew)) {
    return current.join(', ');
  }
  return [...current, trimmedNew].join(', ');
}

export function promoteProductImageToPrimary(existingRaw: string, index: number): string {
  const urls = parseImageUrlsInput(existingRaw);
  if (index <= 0 || index >= urls.length) {
    return urls.join(', ');
  }
  const chosen = urls[index];
  const rest = urls.filter((_, i) => i !== index);
  return [chosen, ...rest].join(', ');
}

export function removeProductImageAt(existingRaw: string, index: number): string {
  const urls = parseImageUrlsInput(existingRaw);
  if (index < 0 || index >= urls.length) {
    return urls.join(', ');
  }
  return urls.filter((_, i) => i !== index).join(', ');
}

export interface ShowcaseCategoryInput {
  id: number;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface ShowcaseProductInput {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  categorySlug: string;
  priceInr: number;
  images: string[];
  isTrending: boolean;
  isBestseller: boolean;
  popularityScore: number;
  cardAccentColor: string;
  createdAt?: string | Date | null;
}

export function isDefaultAiAssetUrl(url: string): boolean {
  return url.trim().startsWith('/src/assets/images/');
}

function productTimestampValue(p: { id: number; createdAt?: string | Date | null }): number {
  if (p.createdAt) {
    const t = new Date(p.createdAt).getTime();
    if (!Number.isNaN(t)) return t;
  }
  return p.id;
}

export function getLatestSkinPerCategory<
  C extends ShowcaseCategoryInput,
  P extends ShowcaseProductInput,
>(categories: C[], products: P[]): Array<{ category: C; latestProduct: P | null }> {
  return categories.map((category) => {
    const slug = category.slug.trim().toLowerCase();
    const matching = products.filter(
      (p) => p.categorySlug.trim().toLowerCase() === slug,
    );
    if (matching.length === 0) {
      return { category, latestProduct: null };
    }
    const sorted = [...matching].sort((a, b) => {
      const timeDiff = productTimestampValue(b) - productTimestampValue(a);
      return timeDiff !== 0 ? timeDiff : b.id - a.id;
    });
    return { category, latestProduct: sorted[0] };
  });
}

export function computeProductSoldCounts(
  orderRows: Array<{
    orderStatus?: string | null;
    items?: Array<{ productId?: number; quantity?: number; isCustom?: boolean }> | null;
  }>,
): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const ord of orderRows) {
    if (ord.orderStatus === 'cancelled') continue;
    const items = Array.isArray(ord.items) ? ord.items : [];
    for (const item of items) {
      if (item.isCustom) continue;
      const pid = Number(item.productId || 0);
      const qty = Math.max(0, Math.floor(Number(item.quantity || 0)));
      if (pid > 0 && qty > 0) {
        counts[pid] = (counts[pid] || 0) + qty;
      }
    }
  }
  return counts;
}

export function getMostSoldShowcaseProducts<P extends ShowcaseProductInput>(
  products: P[],
  soldCounts: Record<number, number>,
  limit = 4,
): Array<{ product: P; soldCount: number }> {
  const withImages = products.filter(
    (p) => Array.isArray(p.images) && p.images.some((img) => Boolean(img?.trim())),
  );

  const ranked = [...withImages].sort((a, b) => {
    const aSold = soldCounts[a.id] || 0;
    const bSold = soldCounts[b.id] || 0;
    if (aSold !== bSold) return bSold - aSold;

    const aNonAi = a.images[0] && !isDefaultAiAssetUrl(a.images[0]) ? 1 : 0;
    const bNonAi = b.images[0] && !isDefaultAiAssetUrl(b.images[0]) ? 1 : 0;
    if (aNonAi !== bNonAi) return bNonAi - aNonAi;

    const aBoost = (a.isBestseller ? 2 : 0) + (a.isTrending ? 1 : 0);
    const bBoost = (b.isBestseller ? 2 : 0) + (b.isTrending ? 1 : 0);
    if (aBoost !== bBoost) return bBoost - aBoost;

    if (a.popularityScore !== b.popularityScore) {
      return b.popularityScore - a.popularityScore;
    }
    return productTimestampValue(b) - productTimestampValue(a);
  });

  return ranked.slice(0, limit).map((product) => ({
    product,
    soldCount: soldCounts[product.id] || 0,
  }));
}



