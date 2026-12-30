import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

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

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  role: text('role').notNull().default('customer'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  subtitle: text('subtitle').notNull(),
  description: text('description').notNull(),
  categorySlug: text('category_slug').notNull(),
  priceInr: integer('price_inr').notNull(),
  originalPriceInr: integer('original_price_inr'),
  images: jsonb('images').$type<string[]>().notNull(),
  backPreviewImage: text('back_preview_image'),
  variants: jsonb('variants').$type<string[]>().notNull(),
  inventory: integer('inventory').notNull().default(50),
  badge: text('badge'),
  isTrending: boolean('is_trending').notNull().default(false),
  isBestseller: boolean('is_bestseller').notNull().default(false),
  isNewArrival: boolean('is_new_arrival').notNull().default(false),
  popularityScore: integer('popularity_score').notNull().default(100),
  cardAccentColor: text('card_accent_color').notNull().default('#1E40AF'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const discountCodes = pgTable('discount_codes', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  type: text('type').notNull(), // 'percent' | 'flat'
  value: integer('value').notNull(),
  minOrderInr: integer('min_order_inr').notNull().default(0),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  customerEmail: text('customer_email'),
  shippingAddress: text('shipping_address').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  pinCode: text('pin_code').notNull(),
  items: jsonb('items').$type<OrderItemSnapshot[]>().notNull(),
  subtotalInr: integer('subtotal_inr').notNull(),
  shippingInr: integer('shipping_inr').notNull(),
  discountCode: text('discount_code'),
  discountInr: integer('discount_inr').notNull().default(0),
  totalInr: integer('total_inr').notNull(),
  paymentMethod: text('payment_method').notNull(),
  paymentMode: text('payment_mode').notNull(), // 'upi_qr' (legacy: razorpay_* / paytm_*)
  paymentStatus: text('payment_status').notNull().default('paid'),
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  orderStatus: text('order_status').notNull().default('confirmed'),
  courierName: text('courier_name'),
  trackingNumber: text('tracking_number'),
  trackingUrl: text('tracking_url'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  customerName: text('customer_name').notNull(),
  city: text('city').notNull().default('New Delhi'),
  rating: integer('rating').notNull(),
  comment: text('comment').notNull(),
  productName: text('product_name'),
  imageUrl: text('image_url'),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const faqs = pgTable('faqs', {
  id: serial('id').primaryKey(),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  category: text('category').notNull().default('general'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const tutorialVideos = pgTable('tutorial_videos', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  videoUrl: text('video_url').notNull(),
  durationLabel: text('duration_label').notNull().default('0:45'),
  sortOrder: integer('sort_order').notNull().default(0),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  announcementText: text('announcement_text').notNull(),
  announcementActive: boolean('announcement_active').notNull().default(true),
  heroHeading: text('hero_heading').notNull(),
  heroSubheading: text('hero_subheading').notNull(),
  heroImageUrl: text('hero_image_url').notNull(),
  instagramUrl: text('instagram_url').notNull(),
  contactEmail: text('contact_email').notNull(),
  whatsappNumber: text('whatsapp_number').notNull(),
  shippingFeeInr: integer('shipping_fee_inr').notNull().default(49),
  freeShippingThresholdInr: integer('free_shipping_threshold_inr').notNull().default(399),
  upiId: text('upi_id').notNull().default(''),
  upiPayeeName: text('upi_payee_name').notNull().default('TAPDILLI'),
  upiQrImageUrl: text('upi_qr_image_url'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  orderNumber: text('order_number'),
  message: text('message').notNull(),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow(),
});
