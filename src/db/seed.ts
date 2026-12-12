import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  discountCodes,
  faqs,
  products,
  siteSettings,
  tutorialVideos,
} from './schema.ts';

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
const IMG_OXBLOOD = '/src/assets/images/skin_oxblood_monolith_1797073954816.jpg';
const IMG_ROSE_ATELIER = '/src/assets/images/skin_rose_atelier_1797073955629.jpg';
const IMG_HERITAGE_SCRIPT = '/src/assets/images/skin_delhi_heritage_script_1797073955750.jpg';
const IMG_KASHMERE_EDITORIAL = '/src/assets/images/studio_craft_editorial_1797072994243.jpg';
const IMG_HOWTO_BLUSH = '/src/assets/images/howto_blush_wrap_1797073954491.jpg';

const LEGACY_PATHS = new Set([
  '/src/assets/images/hero_tapdilli_metro_skins_1796996315512.jpg',
  '/src/assets/images/skin_dilli_monolith_1796996314615.jpg',
  '/src/assets/images/skin_old_delhi_type_1796996315429.jpg',
  '/src/assets/images/skin_connaught_grid_1796996317675.jpg',
  '/src/assets/images/skin_midnight_transit_1796996316837.jpg',
  '/src/assets/images/howto_apply_closeup_1796996318139.jpg',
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
        announcementText: 'Free shipping on orders above ₹399 · Precision-cut for DMRC, NCMC & RuPay Metro Cards',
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
    if (existingSettings && LEGACY_PATHS.has(existingSettings.heroImageUrl)) {
      await db
        .update(siteSettings)
        .set({ heroImageUrl: HERO_BLUSH, updatedAt: new Date() })
        .where(eq(siteSettings.key, 'main'));
    }
  }

  const [{ value: categoryCount }] = await db
    .select({ value: count() })
    .from(categories);

  if (categoryCount === 0) {
    await db
      .insert(categories)
      .values([
        {
          slug: 'minimal',
          name: 'Architectural & Minimal',
          description: 'Warm oxblood arches, clean architectural contours, and understated matte skins.',
          imageUrl: IMG_OXBLOOD,
          sortOrder: 1,
        },
        {
          slug: 'typography',
          name: 'Delhi Street Type',
          description: 'Editorial bilingual transit lettering and heritage pass-inspired graphic prints.',
          imageUrl: IMG_HERITAGE_SCRIPT,
          sortOrder: 2,
        },
        {
          slug: 'geometric',
          name: 'Bauhaus & Grid',
          description: 'Blush petal geometry with crisp burgundy linework for everyday carry.',
          imageUrl: IMG_ROSE_ATELIER,
          sortOrder: 3,
        },
        {
          slug: 'stealth',
          name: 'Heritage & Foil',
          description: 'Deep burgundy and warm metallic editions built for daily Delhi commute.',
          imageUrl: IMG_KASHMERE_EDITORIAL,
          sortOrder: 4,
        },
      ])
      .onConflictDoNothing();
  } else {
    const existingCats = await db.select().from(categories);
    const catDefaults: Record<string, { imageUrl: string; description: string; name?: string }> = {
      minimal: {
        imageUrl: IMG_OXBLOOD,
        description: 'Warm oxblood arches, clean architectural contours, and understated matte skins.',
      },
      typography: {
        imageUrl: IMG_HERITAGE_SCRIPT,
        description: 'Editorial bilingual transit lettering and heritage pass-inspired graphic prints.',
      },
      geometric: {
        imageUrl: IMG_ROSE_ATELIER,
        description: 'Blush petal geometry with crisp burgundy linework for everyday carry.',
      },
      stealth: {
        name: 'Heritage & Foil',
        imageUrl: IMG_KASHMERE_EDITORIAL,
        description: 'Deep burgundy and warm metallic editions built for daily Delhi commute.',
      },
    };
    for (const cat of existingCats) {
      const next = catDefaults[cat.slug];
      if (next && LEGACY_PATHS.has(cat.imageUrl)) {
        await db
          .update(categories)
          .set({
            imageUrl: next.imageUrl,
            description: next.description,
            ...(next.name ? { name: next.name } : {}),
          })
          .where(eq(categories.id, cat.id));
      }
    }
  }

  const [{ value: productCount }] = await db
    .select({ value: count() })
    .from(products);

  if (productCount === 0) {
    await db
      .insert(products)
      .values([
        {
          slug: 'dilli-monolith-skin',
          name: 'Dilli Monolith',
          subtitle: 'Deep Oxblood & Cream Arch Matte',
          description:
            'Inspired by modernist New Delhi colonnades and stepwell geometry. Die-cut to 0.18mm thickness with precision chip cutout so your card glides smoothly through every AFC gate and wallet slot.',
          categorySlug: 'minimal',
<<<<<<< HEAD
          priceInr: 99,
          originalPriceInr: null,
=======
          priceInr: 199,
          originalPriceInr: 249,
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
          images: [IMG_OXBLOOD, HERO_BLUSH],
          backPreviewImage: IMG_HOWTO_BLUSH,
          variants: ['Matte Vinyl (Half Chip)', 'Matte Vinyl (Full Cover)', 'Textured Grip'],
          inventory: 85,
          badge: 'Bestseller',
          isTrending: true,
          isBestseller: true,
          isNewArrival: false,
          popularityScore: 185,
          cardAccentColor: '#670626',
        },
        {
          slug: 'old-delhi-cobalt-type',
          name: 'Heritage Travel Pass',
          subtitle: 'Ivory & Maroon Transit Typography',
          description:
            'Clean geometric pass graphics paired with refined transit typography in deep maroon ink on warm ivory matte vinyl with air-release adhesive channels.',
          categorySlug: 'typography',
<<<<<<< HEAD
          priceInr: 99,
=======
          priceInr: 199,
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
          originalPriceInr: null,
          images: [IMG_HERITAGE_SCRIPT, HERO_BLUSH],
          backPreviewImage: IMG_HOWTO_BLUSH,
          variants: ['Matte Vinyl (Full Cover)', 'Matte Vinyl (Half Chip)'],
          inventory: 64,
          badge: 'Trending',
          isTrending: true,
          isBestseller: true,
          isNewArrival: true,
          popularityScore: 170,
          cardAccentColor: '#670626',
        },
        {
          slug: 'connaught-bauhaus-grid',
          name: 'Rose Atelier Grid',
          subtitle: 'Blush Petal & Burgundy Bauhaus Linework',
          description:
            'Precision modular grid geometry in deep burgundy ink over a soft blush matte finish. Built for commuters who keep their everyday carry sharp, tonal, and unmistakable.',
          categorySlug: 'geometric',
<<<<<<< HEAD
          priceInr: 99,
          originalPriceInr: null,
=======
          priceInr: 229,
          originalPriceInr: 279,
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
          images: [IMG_ROSE_ATELIER, HERO_BLUSH],
          backPreviewImage: IMG_HOWTO_BLUSH,
          variants: ['Matte Vinyl (Half Chip)', 'Matte Vinyl (Full Cover)', 'Satin Shield'],
          inventory: 52,
          badge: 'New Arrival',
          isTrending: true,
          isBestseller: false,
          isNewArrival: true,
          popularityScore: 155,
          cardAccentColor: '#881337',
        },
        {
          slug: 'midnight-contour-stealth',
          name: 'Kashmere Foil Edition',
          subtitle: 'Imperial Burgundy & Gold Accent Wrap',
          description:
            'Rich deep burgundy matte vinyl accented with crisp hairline angles. Resists fingerprint smudges, pocket scuffing, and monsoon humidity without peeling at the corners.',
          categorySlug: 'stealth',
<<<<<<< HEAD
          priceInr: 99,
=======
          priceInr: 219,
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
          originalPriceInr: null,
          images: [IMG_KASHMERE_EDITORIAL, IMG_OXBLOOD],
          backPreviewImage: IMG_HOWTO_BLUSH,
          variants: ['Textured Grip', 'Matte Vinyl (Full Cover)'],
          inventory: 73,
          badge: 'Bestseller',
          isTrending: true,
          isBestseller: true,
          isNewArrival: false,
          popularityScore: 195,
          cardAccentColor: '#4B041B',
        },
        {
          slug: 'urban-grid-halftone',
          name: 'Blush Velvet Wrap',
          subtitle: 'Soft Petal Matte Everyday Finish',
          description:
            'Minimalist tonal blush matte finish designed for clean, subtle everyday carry. Engineered for DMRC smart cards, NCMC transit cards, and standard contactless cards.',
          categorySlug: 'minimal',
<<<<<<< HEAD
          priceInr: 99,
          originalPriceInr: null,
=======
          priceInr: 189,
          originalPriceInr: 229,
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
          images: [HERO_BLUSH, IMG_ROSE_ATELIER],
          backPreviewImage: IMG_HOWTO_BLUSH,
          variants: ['Matte Vinyl (Half Chip)', 'Matte Vinyl (Full Cover)'],
          inventory: 90,
          badge: 'New Arrival',
          isTrending: false,
          isBestseller: false,
          isNewArrival: true,
          popularityScore: 140,
          cardAccentColor: '#9F1239',
        },
        {
          slug: 'transit-id-duo-pack',
          name: 'Atelier Trio Pack',
          subtitle: 'Oxblood, Cream & Blush Bundle',
          description:
            'Curated bundle featuring deep burgundy check, ivory linework, and dusty rose matte skins—ideal for pairing a primary DMRC card with NCMC or office access cards.',
          categorySlug: 'geometric',
<<<<<<< HEAD
          priceInr: 99,
          originalPriceInr: null,
=======
          priceInr: 349,
          originalPriceInr: 449,
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
          images: [HERO_BLUSH, IMG_OXBLOOD],
          backPreviewImage: IMG_HOWTO_BLUSH,
          variants: ['3-Skin Set (Full Cover)', '3-Skin Set (Half Chip)'],
          inventory: 40,
          badge: 'Value Pack',
          isTrending: true,
          isBestseller: true,
          isNewArrival: false,
          popularityScore: 165,
          cardAccentColor: '#670626',
        },
      ])
      .onConflictDoNothing();
  } else {
    const existingProds = await db.select().from(products);
    const prodDefaults: Record<
      string,
      { name: string; subtitle: string; images: string[]; cardAccentColor: string }
    > = {
      'dilli-monolith-skin': {
        name: 'Dilli Monolith',
        subtitle: 'Deep Oxblood & Cream Arch Matte',
        images: [IMG_OXBLOOD, HERO_BLUSH],
        cardAccentColor: '#670626',
      },
      'old-delhi-cobalt-type': {
        name: 'Heritage Travel Pass',
        subtitle: 'Ivory & Maroon Transit Typography',
        images: [IMG_HERITAGE_SCRIPT, HERO_BLUSH],
        cardAccentColor: '#670626',
      },
      'connaught-bauhaus-grid': {
        name: 'Rose Atelier Grid',
        subtitle: 'Blush Petal & Burgundy Bauhaus Linework',
        images: [IMG_ROSE_ATELIER, HERO_BLUSH],
        cardAccentColor: '#881337',
      },
      'midnight-contour-stealth': {
        name: 'Kashmere Foil Edition',
        subtitle: 'Imperial Burgundy & Gold Accent Wrap',
        images: [IMG_KASHMERE_EDITORIAL, IMG_OXBLOOD],
        cardAccentColor: '#4B041B',
      },
      'urban-grid-halftone': {
        name: 'Blush Velvet Wrap',
        subtitle: 'Soft Petal Matte Everyday Finish',
        images: [HERO_BLUSH, IMG_ROSE_ATELIER],
        cardAccentColor: '#9F1239',
      },
      'transit-id-duo-pack': {
        name: 'Atelier Trio Pack',
        subtitle: 'Oxblood, Cream & Blush Bundle',
        images: [HERO_BLUSH, IMG_OXBLOOD],
        cardAccentColor: '#670626',
      },
    };
    for (const prod of existingProds) {
      const next = prodDefaults[prod.slug];
      if (next && prod.images.some((img) => LEGACY_PATHS.has(img))) {
        await db
          .update(products)
          .set({
            name: next.name,
            subtitle: next.subtitle,
            images: next.images,
            backPreviewImage: IMG_HOWTO_BLUSH,
            cardAccentColor: next.cardAccentColor,
          })
          .where(eq(products.id, prod.id));
      }
    }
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
          minOrderInr: 199,
          active: true,
        },
        {
          code: 'METRO50',
          type: 'flat',
          value: 50,
          minOrderInr: 399,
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
}
