export interface SiteSettings {
  id: number;
  key: string;
  announcementText: string;
  announcementActive: boolean;
  heroHeading: string;
  heroSubheading: string;
  heroImageUrl: string;
  instagramUrl: string;
  contactEmail: string;
  whatsappNumber: string;
  shippingFeeInr: number;
  freeShippingThresholdInr: number;
  upiId: string;
  upiPayeeName: string;
  upiQrImageUrl: string | null;
}

export interface Category {
  id: number;
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface Product {
  id: number;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  categorySlug: string;
  priceInr: number;
  originalPriceInr: number | null;
  images: string[];
  backPreviewImage: string | null;
  variants: string[];
  inventory: number;
  badge: string | null;
  isTrending: boolean;
  isBestseller: boolean;
  isNewArrival: boolean;
  popularityScore: number;
  cardAccentColor: string;
  createdAt?: string;
}

export interface Faq {
  id: number;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
}

export interface Review {
  id: number;
  customerName: string;
  city: string;
  rating: number;
  comment: string;
  productName: string | null;
  imageUrl: string | null;
  isPublished: boolean;
  createdAt?: string;
}

export interface TutorialVideo {
  id: number;
  title: string;
  description: string;
  videoUrl: string;
  durationLabel: string;
  sortOrder: number;
}

export interface DiscountCode {
  id: number;
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minOrderInr: number;
  active: boolean;
}

export interface OrderItemSnapshot {
  productId: number;
  slug: string;
  name: string;
  variant: string;
  quantity: number;
  priceInr: number;
  image: string;
  isCustom?: boolean;
  customImageUrl?: string;
  customBackImageUrl?: string;
  customNote?: string;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingAddress: string;
  city: string;
  state: string;
  pinCode: string;
  items: OrderItemSnapshot[];
  subtotalInr: number;
  shippingInr: number;
  discountCode: string | null;
  discountInr: number;
  totalInr: number;
  paymentMethod: string;
  paymentMode: string;
  paymentStatus: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  orderStatus: string;
  courierName: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  orderNumber: string | null;
  message: string;
  status: string;
  createdAt: string;
}

export interface CartItem {
  productId: number;
  slug: string;
  name: string;
  variant: string;
  priceInr: number;
  image: string;
  quantity: number;
  maxInventory: number;
  isCustom?: boolean;
  customImageUrl?: string;
  customBackImageUrl?: string;
  customNote?: string;
}
