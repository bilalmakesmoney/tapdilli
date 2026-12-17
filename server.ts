import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { and, desc, eq, gte, ilike, ne, or, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  categories,
  contactMessages,
  discountCodes,
  faqs,
  orders,
  products,
  reviews,
  siteSettings,
  tutorialVideos,
  type OrderItemSnapshot,
} from './src/db/schema.ts';
import { ensureSeedData } from './src/db/seed.ts';
import {
  claimInitialAdminPassword,
  clearAuthFailures,
  isAuthRateLimited,
  isEnvPasswordConfigured,
  needsAdminSetup,
  recordAuthFailure,
  requireAdmin,
  requireAuth,
  signAdminToken,
  verifyAdminCredentials,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  CUSTOM_SKIN_PRICE_INR,
  calculateCartTotals,
  computeProductSoldCounts,
  getShippingFeeForZone,
  inferShippingZone,
  isValidCustomUploadUrl,
  normalizeIndianPhone,
  sanitizeSafeUrl,
  validateIndianCheckoutForm,
} from './src/utils/commerce.ts';
import { validateUploadedImageDataUrl } from './src/utils/upload.ts';

const PORT = Number(process.env['PORT'] || 3000);
const CHECKOUT_SIGNING_KEY =
  process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');

function getRazorpayConfig() {
  const keyId = process.env['RAZORPAY_KEY_ID']?.trim() || '';
  const keySecret = process.env['RAZORPAY_KEY_SECRET']?.trim() || '';
  return {
    configured: Boolean(keyId && keySecret),
    keyId,
    keySecret,
  };
}

interface PendingCheckoutPayload {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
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
  paymentMode: 'razorpay_live' | 'razorpay_test';
  razorpayOrderId: string | null;
  exp: number;
}

function signCheckoutPayload(payload: PendingCheckoutPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', CHECKOUT_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyCheckoutToken(token: string): PendingCheckoutPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', CHECKOUT_SIGNING_KEY)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as PendingCheckoutPayload;
    if (!parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function generateOrderNumber(): string {
  const num = crypto.randomInt(10000, 99999);
  return `TD-${num}`;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  // Serve uploaded assets safely with strong browser caching
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
      etag: true,
      lastModified: true,
      setHeaders: (res, filePath) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (
          filePath.includes(`${path.sep}catalog${path.sep}`) ||
          filePath.includes(`${path.sep}reviews${path.sep}`)
        ) {
          res.setHeader('Cache-Control', 'public, max-age=2592000, immutable');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
        }
      },
    }),
  );

  // In-memory response cache for hot storefront & product routes
  interface CachedJsonEntry {
    json: string;
    etag: string;
    builtAt: number;
  }
  const STOREFRONT_CACHE_TTL_MS = 60_000;
  let storefrontCache: CachedJsonEntry | null = null;
  const productDetailCache = new Map<string, CachedJsonEntry>();

  function buildJsonCacheEntry(data: unknown): CachedJsonEntry {
    const json = JSON.stringify(data);
    const hash = crypto.createHash('sha256').update(json).digest('hex').slice(0, 16);
    return {
      json,
      etag: `"${hash}"`,
      builtAt: Date.now(),
    };
  }

  function invalidateStorefrontCache() {
    storefrontCache = null;
    productDetailCache.clear();
  }

  // Public customer custom skin artwork upload
  app.post('/api/custom-skin/upload', (req: Request, res: Response) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      const validated = validateUploadedImageDataUrl(dataUrl, 4 * 1024 * 1024);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }

      const filename = `custom_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${validated.ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, filename);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      fs.writeFileSync(targetPath, validated.buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch (error) {
      console.error('Custom skin upload failed:', error);
      res.status(500).json({ error: 'Unable to upload custom image.' });
    }
  });

  // Public Storefront Bundle (cached with ETag + stale-while-revalidate)
  app.get('/api/storefront', async (req: Request, res: Response) => {
    try {
      const now = Date.now();
      if (!storefrontCache || now - storefrontCache.builtAt >= STOREFRONT_CACHE_TTL_MS) {
        await ensureSeedData();
        const [
          settingsRows,
          categoryRows,
          productRows,
          faqRows,
          reviewRows,
          videoRows,
          orderRows,
        ] = await Promise.all([
          db.select().from(siteSettings).where(eq(siteSettings.key, 'main')).limit(1),
          db.select().from(categories).orderBy(categories.sortOrder, categories.id),
          db.select().from(products).orderBy(desc(products.popularityScore), products.id),
          db.select().from(faqs).orderBy(faqs.sortOrder, faqs.id),
          db
            .select()
            .from(reviews)
            .where(eq(reviews.isPublished, true))
            .orderBy(desc(reviews.createdAt)),
          db.select().from(tutorialVideos).orderBy(tutorialVideos.sortOrder, tutorialVideos.id),
          db
            .select({ orderStatus: orders.orderStatus, items: orders.items })
            .from(orders)
            .where(ne(orders.orderStatus, 'cancelled')),
        ]);

        const soldCounts = computeProductSoldCounts(orderRows);
        const rzp = getRazorpayConfig();
        storefrontCache = buildJsonCacheEntry({
          settings: settingsRows[0] ?? null,
          categories: categoryRows,
          products: productRows,
          soldCounts,
          faqs: faqRows,
          reviews: reviewRows,
          tutorialVideos: videoRows,
          razorpayConfigured: rzp.configured,
        });
      }

      res.setHeader('ETag', storefrontCache.etag);
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.setHeader('Vary', 'Accept-Encoding');

      if (req.headers['if-none-match'] === storefrontCache.etag) {
        res.status(304).end();
        return;
      }

      res.type('application/json').send(storefrontCache.json);
    } catch (error) {
      console.error('Failed to load storefront data:', error);
      res.status(500).json({ error: 'Unable to load storefront catalog.' });
    }
  });

  // Single Product Detail (cached with ETag)
  app.get('/api/products/:slug', async (req: Request, res: Response) => {
    try {
      const slug = String(req.params['slug'] || '').trim();
      if (!slug) {
        res.status(400).json({ error: 'Missing product slug' });
        return;
      }

      const now = Date.now();
      let cached = productDetailCache.get(slug);
      if (!cached || now - cached.builtAt >= STOREFRONT_CACHE_TTL_MS) {
        await ensureSeedData();
        const rows = await db
          .select()
          .from(products)
          .where(eq(products.slug, slug))
          .limit(1);
        if (!rows[0]) {
          res.status(404).json({ error: 'Product not found' });
          return;
        }
        const related = await db
          .select()
          .from(products)
          .where(eq(products.categorySlug, rows[0].categorySlug))
          .limit(4);

        cached = buildJsonCacheEntry({
          product: rows[0],
          related: related.filter((p) => p.id !== rows[0].id).slice(0, 3),
        });
        productDetailCache.set(slug, cached);
      }

      res.setHeader('ETag', cached.etag);
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.setHeader('Vary', 'Accept-Encoding');

      if (req.headers['if-none-match'] === cached.etag) {
        res.status(304).end();
        return;
      }

      res.type('application/json').send(cached.json);
    } catch (error) {
      console.error('Failed to load product:', error);
      res.status(500).json({ error: 'Unable to load product.' });
    }
  });

  // Validate Discount Code
  app.post('/api/discounts/validate', async (req: Request, res: Response) => {
    try {
      await ensureSeedData();
      const code = String(req.body?.code || '').trim().toUpperCase();
      const subtotalInr = Number(req.body?.subtotalInr || 0);
      if (!code) {
        res.status(400).json({ error: 'Enter a discount code.' });
        return;
      }
      const rows = await db
        .select()
        .from(discountCodes)
        .where(eq(discountCodes.code, code))
        .limit(1);

      if (!rows[0]) {
        res.status(404).json({ error: 'Invalid discount code.' });
        return;
      }
      const rule = rows[0];
      if (!rule.active) {
        res.status(400).json({ error: 'This discount code is no longer active.' });
        return;
      }
      if (subtotalInr < rule.minOrderInr) {
        res.status(400).json({
          error: `Minimum order of ₹${rule.minOrderInr} required for ${rule.code}.`,
        });
        return;
      }
      res.json({
        discount: {
          code: rule.code,
          type: rule.type as 'percent' | 'flat',
          value: rule.value,
          minOrderInr: rule.minOrderInr,
          active: rule.active,
        },
      });
    } catch (error) {
      console.error('Discount validation error:', error);
      res.status(500).json({ error: 'Unable to validate discount code.' });
    }
  });

  // Create Payment Order (Razorpay Live or Sandbox Test Mode)
  app.post('/api/checkout/create-payment-order', async (req: Request, res: Response) => {
    try {
      await ensureSeedData();
      const body = req.body ?? {};

      const validation = validateIndianCheckoutForm({
        customerName: String(body.customerName || ''),
        customerPhone: String(body.customerPhone || ''),
        customerEmail: String(body.customerEmail || ''),
        shippingAddress: String(body.shippingAddress || ''),
        city: String(body.city || ''),
        state: String(body.state || ''),
        pinCode: String(body.pinCode || ''),
      });

      if (!validation.valid) {
        res.status(400).json({
          error: 'Please check your shipping details.',
          fieldErrors: validation.errors,
        });
        return;
      }

      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (rawItems.length === 0) {
        res.status(400).json({ error: 'Your cart is empty.' });
        return;
      }

      const verifiedItems: OrderItemSnapshot[] = [];
      for (const item of rawItems) {
        const quantity = Math.floor(Number(item.quantity));
        const variant = String(item.variant || 'Matte Vinyl').trim().slice(0, 80);

        if (item.isCustom === true) {
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
            res.status(400).json({ error: 'Invalid custom skin quantity.' });
            return;
          }
          const customImageUrl = String(item.customImageUrl || '').trim();
          if (!isValidCustomUploadUrl(customImageUrl)) {
            res.status(400).json({ error: 'Invalid custom skin artwork reference.' });
            return;
          }
          const fileName = customImageUrl.replace(/^\/uploads\//, '');
          const resolvedUpload = path.resolve(UPLOAD_DIR, fileName);
          if (
            !resolvedUpload.startsWith(UPLOAD_DIR + path.sep) ||
            !fs.existsSync(resolvedUpload)
          ) {
            res.status(400).json({
              error: 'Your uploaded custom artwork could not be found. Please re-upload it.',
            });
            return;
          }
          const customBackImageUrl = String(item.customBackImageUrl || '').trim();
          if (customBackImageUrl) {
            if (!isValidCustomUploadUrl(customBackImageUrl)) {
              res.status(400).json({ error: 'Invalid back custom skin artwork reference.' });
              return;
            }
            const backFileName = customBackImageUrl.replace(/^\/uploads\//, '');
            const resolvedBack = path.resolve(UPLOAD_DIR, backFileName);
            if (
              !resolvedBack.startsWith(UPLOAD_DIR + path.sep) ||
              !fs.existsSync(resolvedBack)
            ) {
              res.status(400).json({
                error: 'Your uploaded back custom artwork could not be found. Please re-upload it.',
              });
              return;
            }
          }

          const customNote = String(item.customNote || '').trim().slice(0, 60) || undefined;

          verifiedItems.push({
            productId: 0,
            slug: 'custom-metro-skin',
            name: customBackImageUrl
              ? 'Custom Metro Card Skins (Front + Back)'
              : 'Custom Metro Card Skin',
            variant,
            quantity,
            priceInr: CUSTOM_SKIN_PRICE_INR,
            image: customImageUrl,
            isCustom: true,
            customImageUrl,
            ...(customBackImageUrl ? { customBackImageUrl } : {}),
            customNote,
          });
          continue;
        }

        const productId = Number(item.productId);
        if (!Number.isInteger(productId) || quantity < 1 || quantity > 20) {
          res.status(400).json({ error: 'Invalid cart item quantity.' });
          return;
        }
        const rows = await db
          .select()
          .from(products)
          .where(eq(products.id, productId))
          .limit(1);
        const prod = rows[0];
        if (!prod) {
          res.status(404).json({ error: 'One or more products are no longer available.' });
          return;
        }
        if (prod.inventory < quantity) {
          res.status(400).json({
            error: `Only ${prod.inventory} units of ${prod.name} remain in stock.`,
          });
          return;
        }
        verifiedItems.push({
          productId: prod.id,
          slug: prod.slug,
          name: prod.name,
          variant,
          quantity,
          priceInr: prod.priceInr,
          image: prod.images[0] || '',
        });
      }

      const [settings] = await db
        .select()
        .from(siteSettings)
        .where(eq(siteSettings.key, 'main'))
        .limit(1);

      const shippingZone = inferShippingZone({
        shippingZone: typeof body.shippingZone === 'string' ? body.shippingZone : null,
        state: String(body.state || ''),
        city: String(body.city || ''),
        pinCode: String(body.pinCode || ''),
      });
      const shippingFeeInr = getShippingFeeForZone(
        shippingZone,
        settings?.shippingFeeInr ?? 49,
      );
      const freeThresholdInr = settings?.freeShippingThresholdInr ?? 399;

      let discountRule = null;
      const requestedCode = String(body.discountCode || '').trim().toUpperCase();
      if (requestedCode) {
        const dRows = await db
          .select()
          .from(discountCodes)
          .where(eq(discountCodes.code, requestedCode))
          .limit(1);
        if (dRows[0]) {
          discountRule = {
            code: dRows[0].code,
            type: dRows[0].type as 'percent' | 'flat',
            value: dRows[0].value,
            minOrderInr: dRows[0].minOrderInr,
            active: dRows[0].active,
          };
        }
      }

      const totals = calculateCartTotals(
        verifiedItems.map((i) => ({ priceInr: i.priceInr, quantity: i.quantity })),
        shippingFeeInr,
        freeThresholdInr,
        discountRule,
      );

      const paymentMethod = ['UPI', 'UPI QR', 'Card / NetBanking'].includes(
        String(body.paymentMethod),
      )
        ? String(body.paymentMethod)
        : 'UPI';

      const orderNumber = generateOrderNumber();
      const rzp = getRazorpayConfig();

      if (rzp.configured) {
        const authBasic = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
        const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authBasic}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: totals.totalInr * 100,
            currency: 'INR',
            receipt: orderNumber,
            notes: {
              customerName: String(body.customerName).trim().slice(0, 80),
              customerPhone: validation.normalizedPhone,
            },
          }),
        });

        if (!rzpResponse.ok) {
          const errText = await rzpResponse.text();
          console.error('Razorpay order creation failed:', errText);
          res.status(502).json({ error: 'Unable to initiate Razorpay payment order.' });
          return;
        }

        const rzpOrder = (await rzpResponse.json()) as { id: string; amount: number };
        const payload: PendingCheckoutPayload = {
          orderNumber,
          customerName: String(body.customerName).trim(),
          customerPhone: validation.normalizedPhone,
          customerEmail: String(body.customerEmail || '').trim(),
          shippingAddress: String(body.shippingAddress).trim(),
          city: String(body.city).trim(),
          state: String(body.state).trim(),
          pinCode: String(body.pinCode).trim(),
          items: verifiedItems,
          subtotalInr: totals.subtotalInr,
          shippingInr: totals.shippingInr,
          discountCode: totals.discountAppliedCode,
          discountInr: totals.discountInr,
          totalInr: totals.totalInr,
          paymentMethod,
          paymentMode: 'razorpay_live',
          razorpayOrderId: rzpOrder.id,
          exp: Date.now() + 15 * 60 * 1000,
        };

        res.json({
          mode: 'razorpay_live',
          keyId: rzp.keyId,
          razorpayOrderId: rzpOrder.id,
          amountPaise: rzpOrder.amount,
          currency: 'INR',
          orderNumber,
          totals,
          checkoutToken: signCheckoutPayload(payload),
        });
        return;
      }

      // Razorpay Sandbox / Test Mode when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured
      const testOrderId = `order_test_${crypto.randomBytes(6).toString('hex')}`;
      const payload: PendingCheckoutPayload = {
        orderNumber,
        customerName: String(body.customerName).trim(),
        customerPhone: validation.normalizedPhone,
        customerEmail: String(body.customerEmail || '').trim(),
        shippingAddress: String(body.shippingAddress).trim(),
        city: String(body.city).trim(),
        state: String(body.state).trim(),
        pinCode: String(body.pinCode).trim(),
        items: verifiedItems,
        subtotalInr: totals.subtotalInr,
        shippingInr: totals.shippingInr,
        discountCode: totals.discountAppliedCode,
        discountInr: totals.discountInr,
        totalInr: totals.totalInr,
        paymentMethod,
        paymentMode: 'razorpay_test',
        razorpayOrderId: testOrderId,
        exp: Date.now() + 15 * 60 * 1000,
      };

      const upiUri = `upi://pay?pa=tapdilli@razorpay&pn=TAPDILLI&tr=${encodeURIComponent(orderNumber)}&am=${totals.totalInr}&cu=INR`;

      res.json({
        mode: 'razorpay_test',
        razorpayOrderId: testOrderId,
        orderNumber,
        totals,
        upiUri,
        checkoutToken: signCheckoutPayload(payload),
      });
    } catch (error) {
      console.error('Create payment order failed:', error);
      res.status(500).json({ error: 'Failed to prepare checkout order.' });
    }
  });

  // Verify Payment & Persist Confirmed Order Only After Verification
  app.post('/api/checkout/verify-payment', async (req: Request, res: Response) => {
    try {
      const checkoutToken = String(req.body?.checkoutToken || '');
      const payload = verifyCheckoutToken(checkoutToken);
      if (!payload) {
        res.status(400).json({ error: 'Checkout session expired or invalid.' });
        return;
      }

      const rzp = getRazorpayConfig();
      let verifiedPaymentId = '';

      if (payload.paymentMode === 'razorpay_live') {
        if (!rzp.configured) {
          res.status(500).json({ error: 'Payment gateway configuration unavailable.' });
          return;
        }
        const razorpayOrderId = String(req.body?.razorpay_order_id || '');
        const razorpayPaymentId = String(req.body?.razorpay_payment_id || '');
        const razorpaySignature = String(req.body?.razorpay_signature || '');

        if (
          !razorpayOrderId ||
          !razorpayPaymentId ||
          !razorpaySignature ||
          razorpayOrderId !== payload.razorpayOrderId
        ) {
          res.status(400).json({ error: 'Incomplete Razorpay verification payload.' });
          return;
        }

        const expectedSig = crypto
          .createHmac('sha256', rzp.keySecret)
          .update(`${razorpayOrderId}|${razorpayPaymentId}`)
          .digest('hex');

        const sigBuf = Buffer.from(razorpaySignature);
        const expBuf = Buffer.from(expectedSig);
        if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
          res.status(400).json({ error: 'Payment signature verification failed.' });
          return;
        }
        verifiedPaymentId = razorpayPaymentId;
      } else {
        // Test / Sandbox mode verification
        if (rzp.configured) {
          res.status(400).json({ error: 'Live Razorpay verification is required.' });
          return;
        }
        if (req.body?.testConfirmed !== true) {
          res.status(400).json({ error: 'Payment confirmation was not completed.' });
          return;
        }
        verifiedPaymentId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;
      }

      // Check idempotency if already placed
      const existing = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, payload.orderNumber))
        .limit(1);

      if (existing[0]) {
        res.json({ order: existing[0] });
        return;
      }

      const createdOrder = await db.transaction(async (tx) => {
        for (const item of payload.items) {
          if (item.isCustom || item.productId === 0) {
            continue;
          }
          const updated = await tx
            .update(products)
            .set({
              inventory: sql`${products.inventory} - ${item.quantity}`,
              popularityScore: sql`${products.popularityScore} + ${item.quantity}`,
            })
            .where(
              and(
                eq(products.id, item.productId),
                gte(products.inventory, item.quantity),
              ),
            )
            .returning({ id: products.id });

          if (updated.length === 0) {
            throw new Error(`Insufficient stock for ${item.name}`);
          }
        }

        const [inserted] = await tx
          .insert(orders)
          .values({
            orderNumber: payload.orderNumber,
            customerName: payload.customerName,
            customerPhone: payload.customerPhone,
            customerEmail: payload.customerEmail || null,
            shippingAddress: payload.shippingAddress,
            city: payload.city,
            state: payload.state,
            pinCode: payload.pinCode,
            items: payload.items,
            subtotalInr: payload.subtotalInr,
            shippingInr: payload.shippingInr,
            discountCode: payload.discountCode,
            discountInr: payload.discountInr,
            totalInr: payload.totalInr,
            paymentMethod: payload.paymentMethod,
            paymentMode: payload.paymentMode,
            paymentStatus: 'paid',
            razorpayOrderId: payload.razorpayOrderId,
            razorpayPaymentId: verifiedPaymentId,
            orderStatus: 'confirmed',
          })
          .returning();

        return inserted;
      });

      invalidateStorefrontCache();
      res.status(201).json({ order: createdOrder });
    } catch (error) {
      console.error('Verify payment failed:', error);
      const message =
        error instanceof Error && error.message.startsWith('Insufficient stock')
          ? error.message
          : 'Unable to verify payment and create order.';
      res.status(400).json({ error: message });
    }
  });

  // Track Order (Requires Order ID + Mobile or Email)
  app.get('/api/orders/track', async (req: Request, res: Response) => {
    try {
      const orderNumber = String(req.query['orderNumber'] || '').trim().toUpperCase();
      const contact = String(req.query['contact'] || '').trim();

      if (!orderNumber || !contact) {
        res.status(400).json({
          error: 'Enter both your Order ID and the mobile number or email used at checkout.',
        });
        return;
      }

      const rows = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, orderNumber))
        .limit(1);

      const order = rows[0];
      if (!order) {
        res.status(404).json({ error: 'No matching order was found.' });
        return;
      }

      const normalizedPhone = normalizeIndianPhone(contact);
      const emailMatches =
        Boolean(order.customerEmail) &&
        order.customerEmail!.toLowerCase() === contact.toLowerCase();
      const phoneMatches =
        normalizedPhone.length === 10 && order.customerPhone === normalizedPhone;

      if (!emailMatches && !phoneMatches) {
        res.status(404).json({ error: 'Order ID and contact details do not match.' });
        return;
      }

      res.json({
        order: {
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          city: order.city,
          state: order.state,
          pinCode: order.pinCode,
          items: order.items,
          subtotalInr: order.subtotalInr,
          shippingInr: order.shippingInr,
          discountInr: order.discountInr,
          totalInr: order.totalInr,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          paymentMode: order.paymentMode,
          orderStatus: order.orderStatus,
          courierName: order.courierName,
          trackingNumber: order.trackingNumber,
          trackingUrl: order.trackingUrl,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
        },
      });
    } catch (error) {
      console.error('Track order failed:', error);
      res.status(500).json({ error: 'Unable to retrieve order tracking.' });
    }
  });

  // Submit genuine customer review
  app.post('/api/reviews', async (req: Request, res: Response) => {
    try {
      await ensureSeedData();
      const customerName = String(req.body?.customerName || '').trim().slice(0, 60);
      const city = String(req.body?.city || 'New Delhi').trim().slice(0, 40);
      const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating || 5))));
      const comment = String(req.body?.comment || '').trim().slice(0, 400);
      const productName = String(req.body?.productName || '').trim().slice(0, 80) || null;
      const imageUrl = sanitizeSafeUrl(String(req.body?.imageUrl || '')) || null;

      if (customerName.length < 2 || comment.length < 10) {
        res.status(400).json({
          error: 'Please provide your name and at least 10 characters in your review.',
        });
        return;
      }

      const [inserted] = await db
        .insert(reviews)
        .values({
          customerName,
          city,
          rating,
          comment,
          productName,
          imageUrl,
          isPublished: true,
        })
        .returning();

      invalidateStorefrontCache();
      res.status(201).json({ review: inserted });
    } catch (error) {
      console.error('Submit review failed:', error);
      res.status(500).json({ error: 'Unable to submit review.' });
    }
  });

  // Contact Support Submission
  app.post('/api/contact', async (req: Request, res: Response) => {
    try {
      const name = String(req.body?.name || '').trim().slice(0, 80);
      const email = String(req.body?.email || '').trim().slice(0, 120);
      const orderNumber = String(req.body?.orderNumber || '').trim().slice(0, 40) || null;
      const message = String(req.body?.message || '').trim().slice(0, 1500);

      if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 8) {
        res.status(400).json({
          error: 'Please enter a valid name, email address, and message.',
        });
        return;
      }

      const [created] = await db
        .insert(contactMessages)
        .values({ name, email, orderNumber, message, status: 'open' })
        .returning();

      res.status(201).json({ message: created });
    } catch (error) {
      console.error('Contact form failed:', error);
      res.status(500).json({ error: 'Unable to send message.' });
    }
  });

  // ================== PROTECTED ADMIN ROUTES ==================

  app.get('/api/admin/auth-config', async (_req: Request, res: Response) => {
    try {
      res.json({
        passwordConfigured: isEnvPasswordConfigured(),
        needsSetup: await needsAdminSetup(),
      });
    } catch (error) {
      console.error('Admin auth-config failed:', error);
      res.status(500).json({ error: 'Unable to read admin auth configuration.' });
    }
  });

  app.post('/api/admin/setup', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isAuthRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many authentication attempts. Please wait 15 minutes before trying again.',
      });
      return;
    }

    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const result = await claimInitialAdminPassword(email, password);
      if (!result.ok) {
        recordAuthFailure(clientIp);
        res.status(result.status).json({ error: result.error });
        return;
      }

      clearAuthFailures(clientIp);
      const token = signAdminToken(result.email);
      res.status(201).json({ token, email: result.email });
    } catch (error) {
      console.error('Admin setup failed:', error);
      res.status(500).json({ error: 'Unable to initialize admin credentials.' });
    }
  });

  const handleAdminPasswordLogin = async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isAuthRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many failed sign-in attempts. Please wait 15 minutes before trying again.',
      });
      return;
    }

    try {
      if (await needsAdminSetup()) {
        res.status(409).json({
          error: 'Admin password has not been configured yet. Complete initial setup first.',
        });
        return;
      }

      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      const valid = await verifyAdminCredentials(email, password);
      if (!valid) {
        recordAuthFailure(clientIp);
        res.status(401).json({ error: 'Invalid admin email or password.' });
        return;
      }

      clearAuthFailures(clientIp);
      const token = signAdminToken(email);
      res.json({ token, email });
    } catch (error) {
      console.error('Admin login failed:', error);
      res.status(500).json({ error: 'Unable to sign in.' });
    }
  };

  app.post('/api/admin/login', handleAdminPasswordLogin);
  app.post('/api/admin/local-login', handleAdminPasswordLogin);

  app.get('/api/admin/me', requireAuth, requireAdmin, (req: AuthRequest, res: Response) => {
    res.json({
      uid: req.user?.uid,
      email: req.user?.email,
      role: req.userRole,
    });
  });

  app.get('/api/admin/dashboard', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedData();
      const searchOrder = String(req.query['orderQuery'] || '').trim();

      const [
        allProducts,
        allCategories,
        allOrders,
        allFaqs,
        allReviews,
        allVideos,
        allDiscounts,
        settingsRows,
        allMessages,
      ] = await Promise.all([
        db.select().from(products).orderBy(desc(products.id)),
        db.select().from(categories).orderBy(categories.sortOrder, categories.id),
        searchOrder
          ? db
              .select()
              .from(orders)
              .where(
                or(
                  ilike(orders.orderNumber, `%${searchOrder}%`),
                  ilike(orders.customerName, `%${searchOrder}%`),
                  ilike(orders.customerPhone, `%${searchOrder}%`),
                ),
              )
              .orderBy(desc(orders.createdAt))
          : db.select().from(orders).orderBy(desc(orders.createdAt)),
        db.select().from(faqs).orderBy(faqs.sortOrder, faqs.id),
        db.select().from(reviews).orderBy(desc(reviews.createdAt)),
        db.select().from(tutorialVideos).orderBy(tutorialVideos.sortOrder, tutorialVideos.id),
        db.select().from(discountCodes).orderBy(desc(discountCodes.id)),
        db.select().from(siteSettings).where(eq(siteSettings.key, 'main')).limit(1),
        db.select().from(contactMessages).orderBy(desc(contactMessages.createdAt)),
      ]);

      res.json({
        products: allProducts,
        categories: allCategories,
        orders: allOrders,
        faqs: allFaqs,
        reviews: allReviews,
        tutorialVideos: allVideos,
        discountCodes: allDiscounts,
        settings: settingsRows[0] ?? null,
        contactMessages: allMessages,
      });
    } catch (error) {
      console.error('Admin dashboard error:', error);
      res.status(500).json({ error: 'Unable to load admin dashboard.' });
    }
  });

  // Upload image safely into public/uploads/
  app.post('/api/admin/upload', requireAuth, requireAdmin, (req: AuthRequest, res: Response) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      const validated = validateUploadedImageDataUrl(dataUrl, 4 * 1024 * 1024);
      if (!validated.ok) {
        res.status(400).json({ error: validated.error });
        return;
      }

      const filename = `skin_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${validated.ext}`;
      const targetPath = path.resolve(UPLOAD_DIR, filename);
      if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      fs.writeFileSync(targetPath, validated.buffer);
      res.status(201).json({ url: `/uploads/${filename}` });
    } catch (error) {
      console.error('Image upload failed:', error);
      res.status(500).json({ error: 'Unable to upload image.' });
    }
  });

  // Product CRUD
  app.post('/api/admin/products', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const name = String(b.name || '').trim();
      const slug =
        String(b.slug || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '') ||
        `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;

      const imgs = (Array.isArray(b.images) ? b.images : [])
        .map((u: unknown) => sanitizeSafeUrl(String(u || '')))
        .filter(Boolean);

      if (!name || imgs.length === 0) {
        res.status(400).json({ error: 'Product name and at least one image are required.' });
        return;
      }

      const [created] = await db
        .insert(products)
        .values({
          slug,
          name,
          subtitle: String(b.subtitle || '').trim() || 'Matte Metro Card Skin',
          description: String(b.description || '').trim() || 'Precision-cut matte vinyl skin.',
          categorySlug: String(b.categorySlug || 'anime').trim(),
          priceInr: Math.max(1, Math.round(Number(b.priceInr || 99))),
          originalPriceInr: b.originalPriceInr ? Math.round(Number(b.originalPriceInr)) : null,
          images: imgs,
          backPreviewImage: sanitizeSafeUrl(String(b.backPreviewImage || '')) || null,
          variants:
            Array.isArray(b.variants) && b.variants.length > 0
              ? b.variants.map((v: unknown) => String(v).trim()).filter(Boolean)
              : ['Matte Vinyl (Full Cover)', 'Matte Vinyl (Half Chip)'],
          inventory: Math.max(0, Math.round(Number(b.inventory ?? 50))),
          badge: String(b.badge || '').trim() || null,
          isTrending: Boolean(b.isTrending),
          isBestseller: Boolean(b.isBestseller),
          isNewArrival: Boolean(b.isNewArrival),
          popularityScore: Number(b.popularityScore || 100),
          cardAccentColor: String(b.cardAccentColor || '#670626').trim(),
        })
        .returning();

      invalidateStorefrontCache();
      res.status(201).json({ product: created });
    } catch (error) {
      console.error('Create product failed:', error);
      res.status(500).json({ error: 'Unable to create product.' });
    }
  });

  app.put('/api/admin/products/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params['id']);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid product ID' });
        return;
      }
      const b = req.body ?? {};
      const imgs = (Array.isArray(b.images) ? b.images : [])
        .map((u: unknown) => sanitizeSafeUrl(String(u || '')))
        .filter(Boolean);

      const [updated] = await db
        .update(products)
        .set({
          name: String(b.name || '').trim(),
          subtitle: String(b.subtitle || '').trim(),
          description: String(b.description || '').trim(),
          categorySlug: String(b.categorySlug || 'anime').trim(),
          priceInr: Math.max(1, Math.round(Number(b.priceInr || 99))),
          originalPriceInr: b.originalPriceInr ? Math.round(Number(b.originalPriceInr)) : null,
          images: imgs.length > 0 ? imgs : ['/src/assets/images/skin_oxblood_monolith_1797073954816.jpg'],
          backPreviewImage: sanitizeSafeUrl(String(b.backPreviewImage || '')) || null,
          variants:
            Array.isArray(b.variants) && b.variants.length > 0
              ? b.variants.map((v: unknown) => String(v).trim()).filter(Boolean)
              : ['Matte Vinyl (Full Cover)'],
          inventory: Math.max(0, Math.round(Number(b.inventory ?? 0))),
          badge: String(b.badge || '').trim() || null,
          isTrending: Boolean(b.isTrending),
          isBestseller: Boolean(b.isBestseller),
          isNewArrival: Boolean(b.isNewArrival),
          cardAccentColor: String(b.cardAccentColor || '#670626').trim(),
        })
        .where(eq(products.id, id))
        .returning();

      invalidateStorefrontCache();
      res.json({ product: updated });
    } catch (error) {
      console.error('Update product failed:', error);
      res.status(500).json({ error: 'Unable to update product.' });
    }
  });

  app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params['id']);
      if (!Number.isInteger(id)) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const deletedRows = await db
        .delete(products)
        .where(eq(products.id, id))
        .returning({ id: products.id });
      if (deletedRows.length === 0) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      invalidateStorefrontCache();
      res.json({ deleted: true, id });
    } catch (error) {
      console.error('Delete product failed:', error);
      res.status(500).json({ error: 'Unable to delete product.' });
    }
  });

  // Category CRUD
  app.post('/api/admin/categories', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const name = String(req.body?.name || '').trim();
      const slug =
        String(req.body?.slug || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-') || name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const description = String(req.body?.description || '').trim() || 'Curated metro skins.';
      const imageUrl =
        sanitizeSafeUrl(String(req.body?.imageUrl || '')) ||
        '/src/assets/images/skin_oxblood_monolith_1797073954816.jpg';

      if (!name) {
        res.status(400).json({ error: 'Category name is required.' });
        return;
      }

      const [created] = await db
        .insert(categories)
        .values({ name, slug, description, imageUrl, sortOrder: Number(req.body?.sortOrder || 10) })
        .returning();
      invalidateStorefrontCache();
      res.status(201).json({ category: created });
    } catch (error) {
      console.error('Create category failed:', error);
      res.status(500).json({ error: 'Unable to create category.' });
    }
  });

  app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await db.delete(categories).where(eq(categories.id, Number(req.params['id'])));
      invalidateStorefrontCache();
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete category failed:', error);
      res.status(500).json({ error: 'Unable to delete category.' });
    }
  });

  // Order Update
  app.patch('/api/admin/orders/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const id = Number(req.params['id']);
      const allowedStatuses = [
        'confirmed',
        'processing',
        'packed',
        'shipped',
        'out_for_delivery',
        'delivered',
        'cancelled',
      ];
      const orderStatus = String(req.body?.orderStatus || 'confirmed');
      if (!allowedStatuses.includes(orderStatus)) {
        res.status(400).json({ error: 'Invalid order status.' });
        return;
      }

      const [updated] = await db
        .update(orders)
        .set({
          orderStatus,
          courierName: String(req.body?.courierName || '').trim() || null,
          trackingNumber: String(req.body?.trackingNumber || '').trim() || null,
          trackingUrl: sanitizeSafeUrl(String(req.body?.trackingUrl || '')) || null,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, id))
        .returning();

      invalidateStorefrontCache();
      res.json({ order: updated });
    } catch (error) {
      console.error('Update order failed:', error);
      res.status(500).json({ error: 'Unable to update order.' });
    }
  });

  // Site Settings Update
  app.put('/api/admin/settings', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const [updated] = await db
        .update(siteSettings)
        .set({
          announcementText: String(b.announcementText || '').trim(),
          announcementActive: Boolean(b.announcementActive),
          heroHeading: String(b.heroHeading || '').trim(),
          heroSubheading: String(b.heroSubheading || '').trim(),
          heroImageUrl:
            sanitizeSafeUrl(String(b.heroImageUrl || '')) ||
            '/src/assets/images/hero_blush_oxblood_skins_1797073352904.jpg',
          instagramUrl:
            sanitizeSafeUrl(String(b.instagramUrl || '')) ||
            'https://www.instagram.com/tapdillil',
          contactEmail: String(b.contactEmail || '').trim(),
          whatsappNumber: String(b.whatsappNumber || '').trim(),
          shippingFeeInr: Math.max(0, Math.round(Number(b.shippingFeeInr ?? 49))),
          freeShippingThresholdInr: Math.max(
            0,
            Math.round(Number(b.freeShippingThresholdInr ?? 399)),
          ),
          updatedAt: new Date(),
        })
        .where(eq(siteSettings.key, 'main'))
        .returning();

      invalidateStorefrontCache();
      res.json({ settings: updated });
    } catch (error) {
      console.error('Update settings failed:', error);
      res.status(500).json({ error: 'Unable to update settings.' });
    }
  });

  // FAQ CRUD
  app.post('/api/admin/faqs', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [created] = await db
        .insert(faqs)
        .values({
          question: String(req.body?.question || '').trim(),
          answer: String(req.body?.answer || '').trim(),
          category: String(req.body?.category || 'general').trim(),
          sortOrder: Number(req.body?.sortOrder || 20),
        })
        .returning();
      invalidateStorefrontCache();
      res.status(201).json({ faq: created });
    } catch (error) {
      console.error('Create FAQ failed:', error);
      res.status(500).json({ error: 'Unable to create FAQ.' });
    }
  });

  app.put('/api/admin/faqs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [updated] = await db
        .update(faqs)
        .set({
          question: String(req.body?.question || '').trim(),
          answer: String(req.body?.answer || '').trim(),
          category: String(req.body?.category || 'general').trim(),
        })
        .where(eq(faqs.id, Number(req.params['id'])))
        .returning();
      invalidateStorefrontCache();
      res.json({ faq: updated });
    } catch (error) {
      console.error('Update FAQ failed:', error);
      res.status(500).json({ error: 'Unable to update FAQ.' });
    }
  });

  app.delete('/api/admin/faqs/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await db.delete(faqs).where(eq(faqs.id, Number(req.params['id'])));
      invalidateStorefrontCache();
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete FAQ failed:', error);
      res.status(500).json({ error: 'Unable to delete FAQ.' });
    }
  });

  // Tutorial Videos CRUD
  app.post('/api/admin/videos', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const videoUrl = sanitizeSafeUrl(String(req.body?.videoUrl || ''));
      if (!videoUrl) {
        res.status(400).json({ error: 'Provide a valid video URL.' });
        return;
      }
      const [created] = await db
        .insert(tutorialVideos)
        .values({
          title: String(req.body?.title || '').trim(),
          description: String(req.body?.description || '').trim(),
          videoUrl,
          durationLabel: String(req.body?.durationLabel || '0:45').trim(),
          sortOrder: Number(req.body?.sortOrder || 5),
        })
        .returning();
      invalidateStorefrontCache();
      res.status(201).json({ video: created });
    } catch (error) {
      console.error('Create video failed:', error);
      res.status(500).json({ error: 'Unable to add video.' });
    }
  });

  app.put('/api/admin/videos/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const videoUrl = sanitizeSafeUrl(String(req.body?.videoUrl || ''));
      const [updated] = await db
        .update(tutorialVideos)
        .set({
          title: String(req.body?.title || '').trim(),
          description: String(req.body?.description || '').trim(),
          videoUrl,
          durationLabel: String(req.body?.durationLabel || '0:45').trim(),
        })
        .where(eq(tutorialVideos.id, Number(req.params['id'])))
        .returning();
      invalidateStorefrontCache();
      res.json({ video: updated });
    } catch (error) {
      console.error('Update video failed:', error);
      res.status(500).json({ error: 'Unable to update video.' });
    }
  });

  app.delete('/api/admin/videos/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await db.delete(tutorialVideos).where(eq(tutorialVideos.id, Number(req.params['id'])));
      invalidateStorefrontCache();
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete video failed:', error);
      res.status(500).json({ error: 'Unable to delete video.' });
    }
  });

  // Reviews Moderation
  app.patch('/api/admin/reviews/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [updated] = await db
        .update(reviews)
        .set({ isPublished: Boolean(req.body?.isPublished) })
        .where(eq(reviews.id, Number(req.params['id'])))
        .returning();
      invalidateStorefrontCache();
      res.json({ review: updated });
    } catch (error) {
      console.error('Toggle review failed:', error);
      res.status(500).json({ error: 'Unable to update review.' });
    }
  });

  app.delete('/api/admin/reviews/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await db.delete(reviews).where(eq(reviews.id, Number(req.params['id'])));
      invalidateStorefrontCache();
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete review failed:', error);
      res.status(500).json({ error: 'Unable to delete review.' });
    }
  });

  // Discount Codes CRUD
  app.post('/api/admin/discounts', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const code = String(req.body?.code || '').trim().toUpperCase();
      if (!code) {
        res.status(400).json({ error: 'Discount code is required.' });
        return;
      }
      const [created] = await db
        .insert(discountCodes)
        .values({
          code,
          type: req.body?.type === 'flat' ? 'flat' : 'percent',
          value: Math.max(1, Math.round(Number(req.body?.value || 10))),
          minOrderInr: Math.max(0, Math.round(Number(req.body?.minOrderInr || 0))),
          active: true,
        })
        .returning();
      res.status(201).json({ discount: created });
    } catch (error) {
      console.error('Create discount failed:', error);
      res.status(500).json({ error: 'Unable to create discount code.' });
    }
  });

  app.patch('/api/admin/discounts/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [updated] = await db
        .update(discountCodes)
        .set({ active: Boolean(req.body?.active) })
        .where(eq(discountCodes.id, Number(req.params['id'])))
        .returning();
      res.json({ discount: updated });
    } catch (error) {
      console.error('Toggle discount failed:', error);
      res.status(500).json({ error: 'Unable to update discount.' });
    }
  });

  app.delete('/api/admin/discounts/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      await db.delete(discountCodes).where(eq(discountCodes.id, Number(req.params['id'])));
      res.json({ deleted: true });
    } catch (error) {
      console.error('Delete discount failed:', error);
      res.status(500).json({ error: 'Unable to delete discount.' });
    }
  });

  app.patch('/api/admin/messages/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
    try {
      const [updated] = await db
        .update(contactMessages)
        .set({ status: String(req.body?.status || 'resolved') })
        .where(eq(contactMessages.id, Number(req.params['id'])))
        .returning();
      res.json({ message: updated });
    } catch (error) {
      console.error('Update message status failed:', error);
      res.status(500).json({ error: 'Unable to update message status.' });
    }
  });

  // Vite Dev Middleware or Static Production Build
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '30d',
        etag: true,
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TAPDILLI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
