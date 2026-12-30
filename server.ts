import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import Razorpay from 'razorpay';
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
import { isValidUpiId } from './src/utils/upi.ts';

const PORT = Number(process.env['PORT'] || 3000);
const CHECKOUT_SIGNING_KEY =
  process.env['SESSION_SECRET'] || crypto.randomBytes(32).toString('hex');

const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');

type RazorpayMode = 'live' | 'test' | 'unconfigured';

function getRazorpayConfig() {
  const keyId = process.env['RAZORPAY_KEY_ID']?.trim() || '';
  const keySecret = process.env['RAZORPAY_KEY_SECRET']?.trim() || '';
  const webhookSecret = process.env['RAZORPAY_WEBHOOK_SECRET']?.trim() || '';
  const configured = Boolean(keyId && keySecret);
  const mode: RazorpayMode = !configured
    ? 'unconfigured'
    : keyId.startsWith('rzp_test_')
      ? 'test'
      : 'live';
  return {
    configured,
    mode,
    keyId,
    keySecret,
    webhookSecret,
    webhookConfigured: Boolean(webhookSecret),
  };
}

function createRazorpayClient(config: ReturnType<typeof getRazorpayConfig>) {
  return new Razorpay({
    key_id: config.keyId,
    key_secret: config.keySecret,
  });
}

async function settleOrderAsPaid(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  expectedAmountPaise?: number;
}): Promise<{ order: typeof orders.$inferSelect; alreadyPaid: boolean } | null> {
  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(orders)
      .where(eq(orders.razorpayOrderId, params.razorpayOrderId))
      .limit(1);

    if (!existing) {
      return null;
    }

    if (
      params.expectedAmountPaise !== undefined &&
      Math.round(existing.totalInr * 100) !== params.expectedAmountPaise
    ) {
      throw new Error('Payment amount mismatch.');
    }

    const [claimed] = await tx
      .update(orders)
      .set({
        paymentStatus: 'paid',
        orderStatus: 'confirmed',
        razorpayPaymentId: params.razorpayPaymentId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(orders.id, existing.id),
          ne(orders.paymentStatus, 'paid'),
        ),
      )
      .returning();

    if (!claimed) {
      const [current] = await tx
        .select()
        .from(orders)
        .where(eq(orders.id, existing.id))
        .limit(1);
      return current ? { order: current, alreadyPaid: true } : null;
    }

    for (const item of claimed.items) {
      if (item.isCustom || item.productId === 0) {
        continue;
      }
      await tx
        .update(products)
        .set({
          inventory: sql`GREATEST(${products.inventory} - ${item.quantity}, 0)`,
          popularityScore: sql`${products.popularityScore} + ${item.quantity}`,
        })
        .where(eq(products.id, item.productId));
    }

    return { order: claimed, alreadyPaid: false };
  });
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
  app.use(
    express.json({
      limit: '8mb',
      verify: (req, _res, buf) => {
        (req as Request & { rawBody?: Buffer }).rawBody = buf;
      },
    }),
  );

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
            .where(and(ne(orders.orderStatus, 'cancelled'), eq(orders.paymentStatus, 'paid'))),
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
          razorpayMode: rzp.mode,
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
        const amountPaise = Math.round(totals.totalInr * 100);
        if (!Number.isFinite(amountPaise) || amountPaise < 100) {
          res.status(400).json({ error: 'Minimum order amount is ₹1.00 (100 paise).' });
          return;
        }

        const rzpClient = createRazorpayClient(rzp);

        let rzpOrder: { id: string; amount: number; currency: string };
        try {
          const created = await rzpClient.orders.create({
            amount: amountPaise,
            currency: 'INR',
            receipt: orderNumber,
            notes: {
              orderNumber,
              customerName: String(body.customerName).trim().slice(0, 80),
              customerPhone: validation.normalizedPhone,
            },
          });
          rzpOrder = {
            id: String(created.id),
            amount: Number(created.amount),
            currency: String(created.currency || 'INR'),
          };
        } catch (rzpErr: unknown) {
          const errObj = rzpErr as { statusCode?: number; error?: { description?: string } };
          console.error('Razorpay order creation failed:', errObj?.error?.description || rzpErr);
          if (errObj?.statusCode === 401) {
            res.status(401).json({ error: 'Razorpay authentication failed. Check your API keys.' });
            return;
          }
          res.status(500).json({ error: 'Unable to initiate Razorpay payment order.' });
          return;
        }

        const dbPaymentMode = rzp.mode === 'live' ? 'razorpay_live' : 'razorpay_test';

        // Persist pending order BEFORE opening Razorpay modal so webhooks can settle
        // paid orders even if the customer closes their browser after paying via UPI app.
        await db.insert(orders).values({
          orderNumber,
          customerName: String(body.customerName).trim(),
          customerPhone: validation.normalizedPhone,
          customerEmail: String(body.customerEmail || '').trim() || null,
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
          paymentMode: dbPaymentMode,
          paymentStatus: 'pending_verification',
          razorpayOrderId: rzpOrder.id,
          razorpayPaymentId: null,
          orderStatus: 'pending',
        });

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
          exp: Date.now() + 60 * 60 * 1000,
        };

        res.json({
          mode: 'razorpay_live',
          gatewayMode: rzp.mode,
          keyId: rzp.keyId,
          order_id: rzpOrder.id,
          razorpayOrderId: rzpOrder.id,
          amount: rzpOrder.amount,
          amountPaise: rzpOrder.amount,
          currency: rzpOrder.currency,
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
        exp: Date.now() + 30 * 60 * 1000,
      };

      res.json({
        mode: 'razorpay_test',
        razorpayOrderId: testOrderId,
        orderNumber,
        totals,
        checkoutToken: signCheckoutPayload(payload),
      });
    } catch (error) {
      console.error('Create payment order failed:', error);
      res.status(500).json({ error: 'Failed to prepare checkout order.' });
    }
  });

  // Verify Payment (instant signature OR server-to-server order status polling) & settle order atomically
  app.post('/api/checkout/verify-payment', async (req: Request, res: Response) => {
    try {
      const checkoutToken = String(req.body?.checkoutToken || '');
      const payload = checkoutToken ? verifyCheckoutToken(checkoutToken) : null;
      const razorpayOrderIdInput = String(req.body?.razorpay_order_id || '').trim();
      const razorpayPaymentIdInput = String(req.body?.razorpay_payment_id || '').trim();
      const razorpaySignatureInput = String(req.body?.razorpay_signature || '').trim();

      const hasAnyVerifyField = Boolean(
        razorpayOrderIdInput || razorpayPaymentIdInput || razorpaySignatureInput,
      );
      if (
        hasAnyVerifyField &&
        !(razorpayOrderIdInput && razorpayPaymentIdInput && razorpaySignatureInput)
      ) {
        res.status(400).json({ error: 'Missing required Razorpay verification fields.' });
        return;
      }

      const rzp = getRazorpayConfig();

      // Lookup durable pending order in DB (survives server restarts mid-payment)
      const lookupOrderId = payload?.razorpayOrderId || razorpayOrderIdInput;
      if (rzp.configured && lookupOrderId && (!payload || payload.paymentMode === 'razorpay_live')) {
        if (!payload && !(razorpayOrderIdInput && razorpayPaymentIdInput && razorpaySignatureInput)) {
          res.status(400).json({ error: 'Checkout session expired or invalid.' });
          return;
        }
        if (payload?.razorpayOrderId && razorpayOrderIdInput && razorpayOrderIdInput !== payload.razorpayOrderId) {
          res.status(400).json({ error: 'Razorpay order reference mismatch.' });
          return;
        }

        // Verify Razorpay signature BEFORE reading or returning any order record
        const hasSignatureTriplet = Boolean(
          razorpayOrderIdInput && razorpayPaymentIdInput && razorpaySignatureInput,
        );
        if (hasSignatureTriplet) {
          const expectedSig = crypto
            .createHmac('sha256', rzp.keySecret)
            .update(`${razorpayOrderIdInput}|${razorpayPaymentIdInput}`)
            .digest('hex');
          const sigBuf = Buffer.from(razorpaySignatureInput);
          const expBuf = Buffer.from(expectedSig);
          if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
            res.status(400).json({ error: 'Payment signature verification failed.' });
            return;
          }
        }

        const [dbOrder] = await db
          .select()
          .from(orders)
          .where(eq(orders.razorpayOrderId, lookupOrderId))
          .limit(1);

        if (!dbOrder) {
          res.status(404).json({ error: 'Checkout order was not found or expired.' });
          return;
        }

        // Safe to return idempotently now that caller proved ownership (token or valid signature)
        if (dbOrder.paymentStatus === 'paid') {
          res.json({ order: dbOrder, alreadyPaid: true });
          return;
        }

        const expectedPaise = Math.round(dbOrder.totalInr * 100);
        const rzpClient = createRazorpayClient(rzp);
        let verifiedPaymentId = '';

        if (hasSignatureTriplet) {
          if (razorpayOrderIdInput !== dbOrder.razorpayOrderId) {
            res.status(400).json({ error: 'Razorpay order reference mismatch.' });
            return;
          }

          // Server-to-server confirm payment entity status, amount, currency, and order link
          let paymentEntity: {
            id: string;
            order_id?: string | null;
            status: string;
            amount: number;
            currency: string;
          };
          try {
            const fetched = await rzpClient.payments.fetch(razorpayPaymentIdInput);
            paymentEntity = {
              id: String(fetched.id),
              order_id: fetched.order_id ? String(fetched.order_id) : null,
              status: String(fetched.status),
              amount: Number(fetched.amount),
              currency: String(fetched.currency || '').toUpperCase(),
            };
          } catch (fetchErr: unknown) {
            const errObj = fetchErr as { statusCode?: number };
            if (errObj?.statusCode === 401) {
              res.status(401).json({ error: 'Razorpay authentication failed.' });
              return;
            }
            res.status(500).json({ error: 'Unable to verify payment status with Razorpay.' });
            return;
          }

          if (
            paymentEntity.order_id !== dbOrder.razorpayOrderId ||
            paymentEntity.currency !== 'INR' ||
            paymentEntity.amount !== expectedPaise
          ) {
            res.status(400).json({ error: 'Verified payment details do not match this order.' });
            return;
          }

          if (paymentEntity.status === 'authorized') {
            try {
              const captured = await rzpClient.payments.capture(
                paymentEntity.id,
                expectedPaise,
                'INR',
              );
              paymentEntity.status = String(captured.status);
            } catch (capErr) {
              console.error('Razorpay auto-capture failed:', capErr);
              res.status(500).json({ error: 'Payment authorized but capture failed. Please retry shortly.' });
              return;
            }
          }

          if (paymentEntity.status !== 'captured') {
            res.status(202).json({
              status: 'pending',
              message: 'Payment is still being processed by Razorpay.',
            });
            return;
          }

          verifiedPaymentId = paymentEntity.id;
        } else {
          // Automatic server-to-server polling fallback (e.g. after mobile UPI app switch)
          let statusItems: Array<{
            id: string;
            status: string;
            amount: number;
            currency: string;
          }> = [];
          try {
            const statusData = await rzpClient.orders.fetchPayments(lookupOrderId);
            statusItems = (statusData.items || []).map((item) => ({
              id: String(item.id),
              status: String(item.status),
              amount: Number(item.amount),
              currency: String(item.currency || '').toUpperCase(),
            }));
          } catch (pollErr: unknown) {
            const errObj = pollErr as { statusCode?: number };
            if (errObj?.statusCode === 401) {
              res.status(401).json({ error: 'Razorpay authentication failed.' });
              return;
            }
            res.status(500).json({ error: 'Unable to check payment status with Razorpay.' });
            return;
          }

          const paid = statusItems.find(
            (p) =>
              p.currency === 'INR' &&
              p.amount === expectedPaise &&
              (p.status === 'captured' || p.status === 'authorized'),
          );
          if (!paid) {
            res.status(202).json({ status: 'pending', message: 'Waiting for payment confirmation.' });
            return;
          }

          if (paid.status === 'authorized') {
            try {
              await rzpClient.payments.capture(paid.id, expectedPaise, 'INR');
            } catch (capErr) {
              console.error('Razorpay auto-capture during poll failed:', capErr);
              res.status(202).json({ status: 'pending', message: 'Capturing payment with Razorpay.' });
              return;
            }
          }

          verifiedPaymentId = paid.id;
        }

        const settled = await settleOrderAsPaid({
          razorpayOrderId: lookupOrderId,
          razorpayPaymentId: verifiedPaymentId,
          expectedAmountPaise: expectedPaise,
        });
        if (!settled) {
          res.status(404).json({ error: 'Order record not found.' });
          return;
        }

        invalidateStorefrontCache();
        res.status(settled.alreadyPaid ? 200 : 201).json({
          order: settled.order,
          alreadyPaid: settled.alreadyPaid,
        });
        return;
      }

      if (!payload) {
        res.status(400).json({ error: 'Checkout session expired or invalid.' });
        return;
      }

      if (payload.paymentMode === 'razorpay_live') {
        res.status(500).json({ error: 'Razorpay gateway configuration unavailable.' });
        return;
      }

      // Test / Sandbox preview mode verification (strictly disabled when real keys are configured)
      if (rzp.configured) {
        res.status(400).json({ error: 'Live Razorpay verification is required.' });
        return;
      }
      if (req.body?.testConfirmed !== true) {
        res.status(400).json({ error: 'Payment confirmation was not completed.' });
        return;
      }
      const verifiedPaymentId = `pay_test_${crypto.randomBytes(6).toString('hex')}`;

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
        error instanceof Error &&
        (error.message.startsWith('Insufficient stock') ||
          error.message === 'Payment amount mismatch.')
          ? error.message
          : 'Unable to verify payment and create order.';
      res.status(400).json({ error: message });
    }
  });

  // Razorpay Webhook (Authoritative background payment confirmation & failure tracking)
  app.post('/api/webhooks/razorpay', async (req: Request, res: Response) => {
    try {
      const rzp = getRazorpayConfig();
      if (!rzp.webhookSecret) {
        res.status(503).json({ error: 'Razorpay webhook secret not configured.' });
        return;
      }
      const receivedSig = String(req.headers['x-razorpay-signature'] || '');
      const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
      if (!receivedSig || !rawBody) {
        res.status(400).json({ error: 'Missing webhook signature or payload.' });
        return;
      }
      const expectedSig = crypto
        .createHmac('sha256', rzp.webhookSecret)
        .update(rawBody)
        .digest('hex');

      const sigBuf = Buffer.from(receivedSig);
      const expBuf = Buffer.from(expectedSig);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.status(400).json({ error: 'Invalid webhook signature.' });
        return;
      }

      const event = req.body as {
        event?: string;
        payload?: {
          payment?: {
            entity?: {
              id?: string;
              order_id?: string;
              status?: string;
              amount?: number;
              currency?: string;
            };
          };
          order?: {
            entity?: {
              id?: string;
              amount_paid?: number;
              currency?: string;
              status?: string;
            };
          };
        };
      };

      const paymentEntity = event.payload?.payment?.entity;
      const orderEntity = event.payload?.order?.entity;

      if (event.event === 'payment.captured' || event.event === 'order.paid') {
        const rzpOrderId = paymentEntity?.order_id || orderEntity?.id;
        const rzpPaymentId = paymentEntity?.id || '';
        const paidAmount = Number(paymentEntity?.amount ?? orderEntity?.amount_paid ?? 0);
        const currency = String(paymentEntity?.currency || orderEntity?.currency || '').toUpperCase();

        if (event.event === 'payment.captured' && paymentEntity?.status !== 'captured') {
          res.json({ received: true, ignored: true });
          return;
        }

        if (rzpOrderId && currency === 'INR' && Number.isFinite(paidAmount) && paidAmount > 0) {
          const settled = await settleOrderAsPaid({
            razorpayOrderId: rzpOrderId,
            razorpayPaymentId: rzpPaymentId || `rzp_wh_${rzpOrderId}`,
            expectedAmountPaise: paidAmount,
          });
          if (settled && !settled.alreadyPaid) {
            invalidateStorefrontCache();
          }
        }
      } else if (event.event === 'payment.failed') {
        const rzpOrderId = paymentEntity?.order_id;
        if (rzpOrderId) {
          await db
            .update(orders)
            .set({
              paymentStatus: 'rejected',
              orderStatus: 'cancelled',
              ...(paymentEntity?.id ? { razorpayPaymentId: paymentEntity.id } : {}),
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(orders.razorpayOrderId, rzpOrderId),
                eq(orders.paymentStatus, 'pending_verification'),
              ),
            );
          invalidateStorefrontCache();
        }
      }

      res.json({ received: true });
    } catch (error) {
      console.error('Razorpay webhook error:', error);
      res.status(500).json({ error: 'Webhook processing failed.' });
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

      const rzp = getRazorpayConfig();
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
        paymentGateway: {
          configured: rzp.configured,
          mode: rzp.mode,
          webhookConfigured: rzp.webhookConfigured,
        },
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
        'pending',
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

      const updateFields: Partial<typeof orders.$inferInsert> = {
        orderStatus,
        courierName: String(req.body?.courierName || '').trim() || null,
        trackingNumber: String(req.body?.trackingNumber || '').trim() || null,
        trackingUrl: sanitizeSafeUrl(String(req.body?.trackingUrl || '')) || null,
        updatedAt: new Date(),
      };

      const rawPaymentStatus = req.body?.paymentStatus;
      if (rawPaymentStatus !== undefined && rawPaymentStatus !== null && rawPaymentStatus !== '') {
        const allowedPaymentStatuses = ['pending_verification', 'paid', 'rejected'];
        const normalizedPaymentStatus = String(rawPaymentStatus);
        if (!allowedPaymentStatuses.includes(normalizedPaymentStatus)) {
          res.status(400).json({ error: 'Invalid payment status.' });
          return;
        }
        updateFields.paymentStatus = normalizedPaymentStatus;
      }

      const [updated] = await db
        .update(orders)
        .set(updateFields)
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
      const rawUpiId = String(b.upiId ?? '').trim();
      if (rawUpiId && !isValidUpiId(rawUpiId)) {
        res.status(400).json({ error: 'Enter a valid UPI ID (e.g. yourname@fam or name@ybl).' });
        return;
      }
      const rawQrUrl = String(b.upiQrImageUrl ?? '').trim();
      const safeQrUrl = rawQrUrl ? sanitizeSafeUrl(rawQrUrl) : null;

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
          upiId: rawUpiId,
          upiPayeeName: String(b.upiPayeeName ?? 'TAPDILLI').trim().slice(0, 60) || 'TAPDILLI',
          upiQrImageUrl: safeQrUrl,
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
