import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  discountCodes,
  faqs,
  products,
  reviews,
  siteSettings,
  tutorialVideos,
} from './schema.ts';
import { DRIVE_CATEGORIES, DRIVE_PRODUCTS } from './catalogData.ts';
import { DRIVE_REVIEWS } from './reviewsSeedData.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

const HERO_BLUSH = '/src/assets/images/hero_blush_oxblood_skins_1797073352904.jpg';

const LEGACY_HERO_PATHS = new Set([
  '/src/assets/images/hero_tapdilli_metro_skins_1796996315512.jpg',
  '/src/assets/images/skin_dilli_monolith_1796996314615.jpg',
  '/src/assets/images/skin_old_delhi_type_1796996315429.jpg',
  '/src/assets/images/skin_connaught_grid_1796996317675.jpg',
  '/src/assets/images/skin_midnight_transit_1796996316837.jpg',
  '/src/assets/images/howto_apply_closeup_1796996318139.jpg',
]);

const LEGACY_CATEGORY_SLUGS = new Set(['minimal', 'typography', 'geometric']);

const LEGACY_PRODUCT_SLUGS = new Set([
  'dilli-monolith-skin',
  'old-delhi-cobalt-type',
  'connaught-bauhaus-grid',
  'midnight-contour-stealth',
  'urban-grid-halftone',
  'transit-id-duo-pack',
  'spider-verse-gwen-miles-duo',
]);

async function runSeed(): Promise<void> {
  const [{ value: settingsCount }] = await db
    .select({ value: count() })
    .from(siteSettings);

  if (settingsCount === 0) {
    await db
      .insert(siteSettings)
      .values({
        key: 'main',
        announcementText:
          'Free shipping on orders above ₹399 · Precision-cut 2-skin sets (Front + Back) for ₹99',
        announcementActive: true,
        heroHeading: 'Your Metro Card. Your Style.',
        heroSubheading:
          'Ultra-thin 3M-grade matte vinyl skins engineered for daily tap-and-go commuters. Zero signal interference, bubble-free application, clean removal.',
        heroImageUrl: HERO_BLUSH,
        instagramUrl: 'https://www.instagram.com/tapdillil',
        contactEmail: 'hello@tapdilli.in',
        whatsappNumber: '919876543210',
        shippingFeeInr: 49,
        freeShippingThresholdInr: 399,
      })
      .onConflictDoNothing();
  } else {
    const [existingSettings] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.key, 'main'));
    if (existingSettings && LEGACY_HERO_PATHS.has(existingSettings.heroImageUrl)) {
      await db
        .update(siteSettings)
        .set({ heroImageUrl: HERO_BLUSH, updatedAt: new Date() })
        .where(eq(siteSettings.key, 'main'));
    }
  }

  // Sync categories cleanly: remove legacy starter categories & seed Drive categories only before initial catalog lock
  const [catalogMarker] = await db
    .select({ id: siteSettings.id })
    .from(siteSettings)
    .where(eq(siteSettings.key, 'catalog_seeded_v1'))
    .limit(1);

  const existingCats = await db.select().from(categories);
  for (const cat of existingCats) {
    if (LEGACY_CATEGORY_SLUGS.has(cat.slug)) {
      await db.delete(categories).where(eq(categories.id, cat.id));
    }
  }
  if (!catalogMarker) {
    for (const cat of DRIVE_CATEGORIES) {
      await db
        .insert(categories)
        .values(cat)
        .onConflictDoUpdate({
          target: categories.slug,
          set: {
            name: cat.name,
            description: cat.description,
            imageUrl: cat.imageUrl,
            sortOrder: cat.sortOrder,
          },
        });
    }
  }

  // Remove any legacy starter/deleted products, and seed DRIVE_PRODUCTS only on an empty unseeded catalog
  const existingProds = await db.select().from(products);
  for (const prod of existingProds) {
    const firstImg = prod.images[0] || '';
    const isLegacyAsset =
      LEGACY_PRODUCT_SLUGS.has(prod.slug) ||
      firstImg.startsWith('/src/assets/images/') ||
      firstImg.startsWith('/uploads/gojo_infinity_') ||
      firstImg.startsWith('/uploads/skin_');
    if (isLegacyAsset) {
      await db.delete(products).where(eq(products.id, prod.id));
    }
  }

  const remainingProds = await db.select().from(products);
  if (!catalogMarker && remainingProds.length === 0) {
    await db.insert(products).values(DRIVE_PRODUCTS).onConflictDoNothing();
  }

  if (!catalogMarker) {
    await db
      .insert(siteSettings)
      .values({
        key: 'catalog_seeded_v1',
        announcementText: 'catalog_seeded_v1',
        announcementActive: false,
        heroHeading: 'catalog_seeded_v1',
        heroSubheading: 'catalog_seeded_v1',
        heroImageUrl: HERO_BLUSH,
        instagramUrl: 'https://www.instagram.com/tapdillil',
        contactEmail: 'hello@tapdilli.in',
        whatsappNumber: '919876543210',
        shippingFeeInr: 49,
        freeShippingThresholdInr: 399,
      })
      .onConflictDoNothing();
  }

  const [{ value: discountCount }] = await db
    .select({ value: count() })
    .from(discountCodes);

  if (discountCount === 0) {
    await db
      .insert(discountCodes)
      .values([
        {
          code: 'TAP10',
          type: 'percent',
          value: 10,
          minOrderInr: 149,
          active: true,
        },
        {
          code: 'METRO50',
          type: 'flat',
          value: 50,
          minOrderInr: 299,
          active: true,
        },
      ])
      .onConflictDoNothing();
  }

  const [{ value: faqCount }] = await db.select({ value: count() }).from(faqs);
  if (faqCount === 0) {
    await db.insert(faqs).values([
      {
        question: 'What are metro card skins?',
        answer:
          'TAPDILLI metro card skins are precision-cut, ultra-thin (0.18mm) matte vinyl wraps that adhere cleanly to standard DMRC, NCMC, and contactless transit cards without affecting NFC tap performance.',
        category: 'general',
        sortOrder: 1,
      },
      {
        question: 'Are the skins easy to apply?',
        answer:
          'Yes. Every skin uses air-release channel adhesive, allowing you to lift, reposition, and smooth out bubbles with your thumb in under 60 seconds.',
        category: 'general',
        sortOrder: 2,
      },
      {
        question: 'Are they reusable?',
        answer:
          'You can reposition the skin multiple times during initial installation. Once firmly pressed and cured for 24 hours, it is designed as a durable single-card wrap.',
        category: 'general',
        sortOrder: 3,
      },
      {
        question: 'Will they damage my metro card?',
        answer:
          'No. Our removable acrylic adhesive peels off cleanly without tearing card lamination or leaving sticky residue behind.',
        category: 'general',
        sortOrder: 4,
      },
      {
        question: 'How long does delivery take?',
        answer:
          'Orders across Delhi NCR typically arrive in 2–3 business days. Pan-India shipping takes 3–6 business days depending on your PIN code.',
        category: 'general',
        sortOrder: 5,
      },
      {
        question: 'Do you offer prepaid payment?',
        answer:
          'Yes, we accept instant UPI, UPI QR, and supported prepaid payment methods via Razorpay checkout.',
        category: 'general',
        sortOrder: 6,
      },
      {
        question: 'How can I track my order?',
        answer:
          'Visit the Track Your Order page and enter your Order ID along with the mobile number or email used at checkout to view live status and courier details.',
        category: 'general',
        sortOrder: 7,
      },
      {
        question: 'What if I receive a damaged product?',
        answer:
          'Reach out within 48 hours of delivery via our Contact page or WhatsApp with your Order ID and a photo, and we will ship a free replacement.',
        category: 'general',
        sortOrder: 8,
      },
      {
        question: 'Should I choose Full Cover or Half Chip?',
        answer:
          'Standard DMRC metro cards have no exposed EMV chip, so Full Cover works seamlessly. If you are wrapping an NCMC RuPay debit/metro card with a visible gold chip, select Half Chip.',
        category: 'application',
        sortOrder: 9,
      },
      {
        question: 'What if a small air bubble remains after sticking?',
        answer:
          'Gently lift the nearest corner only up to the bubble, then smooth outward from the center using a clean cloth or spare card edge.',
        category: 'application',
        sortOrder: 10,
      },
    ]);
  }

  const [{ value: videoCount }] = await db
    .select({ value: count() })
    .from(tutorialVideos);
  if (videoCount === 0) {
    await db.insert(tutorialVideos).values([
      {
        title: '60-Second Bubble-Free Application Guide',
        description:
          'Watch how to clean your card, align the top corner edge, and smooth the vinyl wrap cleanly.',
        videoUrl: 'https://www.youtube.com/embed/ScMzIvxBSi4',
        durationLabel: '0:58',
        sortOrder: 1,
      },
      {
        title: 'Clean Removal & Card Swap Walkthrough',
        description:
          'How to peel off an older skin cleanly without residue before applying a fresh drop.',
        videoUrl: 'https://www.youtube.com/embed/aqz-KE-bpKQ',
        durationLabel: '0:35',
        sortOrder: 2,
      },
    ]);
  }

  // Seed verified customer DM reviews once without altering products or deleted reviews later
  const [reviewsMarker] = await db
    .select({ id: siteSettings.id })
    .from(siteSettings)
    .where(eq(siteSettings.key, 'reviews_seeded_v1'))
    .limit(1);

  if (!reviewsMarker) {
    const [{ value: reviewCount }] = await db
      .select({ value: count() })
      .from(reviews);

    if (reviewCount === 0) {
      await db.insert(reviews).values(DRIVE_REVIEWS);
    }

    await db
      .insert(siteSettings)
      .values({
        key: 'reviews_seeded_v1',
        announcementText: 'reviews_seeded_v1',
        announcementActive: false,
        heroHeading: 'reviews_seeded_v1',
        heroSubheading: 'reviews_seeded_v1',
        heroImageUrl: HERO_BLUSH,
        instagramUrl: 'https://www.instagram.com/tapdillil',
        contactEmail: 'hello@tapdilli.in',
        whatsappNumber: '919876543210',
        shippingFeeInr: 49,
        freeShippingThresholdInr: 399,
      })
      .onConflictDoNothing();
  }
}
