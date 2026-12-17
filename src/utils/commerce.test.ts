import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  computeProductSoldCounts,
  CUSTOM_SKIN_PRICE_INR,
  filterAndSortProducts,
  getCartItemKey,
  getLatestSkinPerCategory,
  getMostSoldShowcaseProducts,
  getOrderTimelineSteps,
  getShippingFeeForZone,
  inferShippingZone,
  isDefaultAiAssetUrl,
  isRawSkinArtworkUrl,
  isValidCustomUploadUrl,
  mergeUploadedProductImage,
  normalizeIndianPhone,
  parseImageUrlsInput,
  promoteProductImageToPrimary,
  removeProductImageAt,
  SAMPLE_PRODUCT_PLACEHOLDER_URL,
  sanitizeSafeUrl,
  toYouTubeEmbedUrl,
  validateIndianCheckoutForm,
} from './commerce';
import { validateUploadedImageDataUrl } from './upload';
import { detectDualCardBoxes } from './sheetSplitter';

test('calculateCartTotals computes subtotal, free shipping, and percentage discount', () => {
  const totals = calculateCartTotals(
    [
      { priceInr: 199, quantity: 2 },
      { priceInr: 249, quantity: 1 },
    ],
    49,
    399,
    {
      code: 'DILLI10',
      type: 'percent',
      value: 10,
      minOrderInr: 299,
      active: true,
    },
  );

  assert.equal(totals.subtotalInr, 647);
  assert.equal(totals.discountInr, 65);
  assert.equal(totals.shippingInr, 0);
  assert.equal(totals.totalInr, 582);
  assert.equal(totals.discountAppliedCode, 'DILLI10');
});

test('calculateCartTotals charges shipping when below free-shipping threshold after discount', () => {
  const totals = calculateCartTotals(
    [{ priceInr: 199, quantity: 1 }],
    49,
    399,
    null,
  );

  assert.equal(totals.subtotalInr, 199);
  assert.equal(totals.shippingInr, 49);
  assert.equal(totals.totalInr, 248);
  assert.equal(totals.freeShippingRemainingInr, 200);
});

test('validateIndianCheckoutForm normalizes +91 numbers and catches invalid PIN codes', () => {
  assert.equal(normalizeIndianPhone('+91 98765 43210'), '9876543210');

  const valid = validateIndianCheckoutForm({
    customerName: 'Aarav Sharma',
    customerPhone: '+91 98765 43210',
    customerEmail: 'aarav@example.com',
    shippingAddress: '42 Hauz Khas Village',
    city: 'New Delhi',
    state: 'Delhi',
    pinCode: '110016',
  });
  assert.equal(valid.valid, true);
  assert.equal(valid.normalizedPhone, '9876543210');

  const invalid = validateIndianCheckoutForm({
    customerName: 'A',
    customerPhone: '12345',
    customerEmail: 'bad-email',
    shippingAddress: 'Short',
    city: '',
    state: '',
    pinCode: '000012',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.customerName);
  assert.ok(invalid.errors.customerPhone);
  assert.ok(invalid.errors.pinCode);
});

test('filterAndSortProducts filters by category and sorts by price ascending', () => {
  const sample = [
    {
      id: 1,
      name: 'Monolith',
      subtitle: 'Brutalist slab',
      categorySlug: 'minimal',
      priceInr: 249,
      isTrending: true,
      isBestseller: false,
      isNewArrival: false,
      popularityScore: 90,
    },
    {
      id: 2,
      name: 'Old Delhi Type',
      subtitle: 'Cobalt print',
      categorySlug: 'typography',
      priceInr: 179,
      isTrending: false,
      isBestseller: true,
      isNewArrival: true,
      popularityScore: 120,
    },
    {
      id: 3,
      name: 'Connaught Grid',
      subtitle: 'Bauhaus square',
      categorySlug: 'minimal',
      priceInr: 199,
      isTrending: true,
      isBestseller: true,
      isNewArrival: false,
      popularityScore: 140,
    },
  ];

  const result = filterAndSortProducts(sample, {
    category: 'minimal',
    sortBy: 'price-asc',
  });

  assert.equal(result.length, 2);
  assert.equal(result[0].name, 'Connaught Grid');
  assert.equal(result[1].name, 'Monolith');
});

test('getOrderTimelineSteps maps shipped status accurately', () => {
  const steps = getOrderTimelineSteps('shipped');
  assert.equal(steps[0].state, 'completed');
  assert.equal(steps[2].state, 'completed');
  assert.equal(steps[3].state, 'current');
  assert.equal(steps[4].state, 'upcoming');
});

test('sanitizeSafeUrl blocks javascript schemes and converts YouTube links', () => {
  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeSafeUrl('/src/assets/images/test.jpg'), '/src/assets/images/test.jpg');
  assert.equal(
    toYouTubeEmbedUrl('https://youtu.be/dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  );
});

test('custom upload validation accepts valid PNG magic bytes and rejects spoofed or invalid URLs', () => {
  assert.equal(CUSTOM_SKIN_PRICE_INR, 99);
  assert.equal(isValidCustomUploadUrl('/uploads/custom_17123456_abcd1234.png'), true);
  assert.equal(isValidCustomUploadUrl('/uploads/../etc/passwd.png'), false);
  assert.equal(isValidCustomUploadUrl('https://evil.example/a.png'), false);

  const keyA = getCartItemKey({
    productId: 0,
    variant: 'Full Cover · Matte Vinyl',
    customImageUrl: '/uploads/custom_1_aa.png',
  });
  const keyB = getCartItemKey({
    productId: 0,
    variant: 'Full Cover · Matte Vinyl',
    customImageUrl: '/uploads/custom_2_bb.png',
  });
  const keyC = getCartItemKey({
    productId: 0,
    variant: 'Full Cover · Matte Vinyl',
    customImageUrl: '/uploads/custom_1_aa.png',
    customBackImageUrl: '/uploads/custom_3_cc.png',
  });
  assert.notEqual(keyA, keyB);
  assert.notEqual(keyA, keyC);

  const pngBytes = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  ]);
  const validPng = validateUploadedImageDataUrl(
    `data:image/png;base64,${pngBytes.toString('base64')}`,
  );
  assert.equal(validPng.ok, true);
  if (validPng.ok) {
    assert.equal(validPng.ext, 'png');
  }

  const fakePng = validateUploadedImageDataUrl(
    `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`,
  );
  assert.equal(fakePng.ok, false);
});

test('product skin artwork helpers manage upload priority cleanly', () => {
  assert.equal(isRawSkinArtworkUrl('/uploads/skin_123_abc.jpg'), true);
  assert.equal(isRawSkinArtworkUrl('/src/assets/images/skin_oxblood_monolith.jpg'), false);

  const firstUpload = mergeUploadedProductImage('', '/uploads/skin_1_aa.jpg');
  assert.equal(firstUpload, '/uploads/skin_1_aa.jpg');

  const replacingUntouchedPlaceholder = mergeUploadedProductImage(
    SAMPLE_PRODUCT_PLACEHOLDER_URL,
    '/uploads/skin_1_aa.jpg',
  );
  assert.equal(replacingUntouchedPlaceholder, '/uploads/skin_1_aa.jpg');

  const secondUpload = mergeUploadedProductImage(firstUpload, '/uploads/skin_2_bb.jpg');
  assert.deepEqual(parseImageUrlsInput(secondUpload), [
    '/uploads/skin_1_aa.jpg',
    '/uploads/skin_2_bb.jpg',
  ]);

  const promoted = promoteProductImageToPrimary(secondUpload, 1);
  assert.deepEqual(parseImageUrlsInput(promoted), [
    '/uploads/skin_2_bb.jpg',
    '/uploads/skin_1_aa.jpg',
  ]);

  const removed = removeProductImageAt(promoted, 1);
  assert.deepEqual(parseImageUrlsInput(removed), ['/uploads/skin_2_bb.jpg']);
});

test('featured category selector picks latest skin per category and showcase ranks most sold skins', () => {
  assert.equal(isDefaultAiAssetUrl('/src/assets/images/skin_oxblood_monolith.jpg'), true);
  assert.equal(isDefaultAiAssetUrl('/uploads/skin_123.jpg'), false);

  const cats = [
    { id: 1, slug: 'anime', name: 'Anime', description: 'Anime', imageUrl: '/src/assets/images/a.jpg', sortOrder: 1 },
    { id: 2, slug: 'dc', name: 'DC', description: 'DC', imageUrl: '/src/assets/images/b.jpg', sortOrder: 2 },
    { id: 3, slug: 'empty-cat', name: 'Empty', description: 'None yet', imageUrl: '/src/assets/images/c.jpg', sortOrder: 3 },
  ];

  const prods = [
    {
      id: 10,
      slug: 'naruto',
      name: 'Naruto',
      subtitle: 'Matte',
      categorySlug: 'anime',
      priceInr: 99,
      images: ['/uploads/naruto.jpg'],
      isTrending: true,
      isBestseller: false,
      popularityScore: 100,
      cardAccentColor: '#670626',
      createdAt: '2026-12-12T10:00:00Z',
    },
    {
      id: 11,
      slug: 'tokyo-ghoul',
      name: 'Tokyo Ghoul',
      subtitle: 'Matte',
      categorySlug: 'anime',
      priceInr: 99,
      images: ['/uploads/ghoul.jpg'],
      isTrending: true,
      isBestseller: true,
      popularityScore: 100,
      cardAccentColor: '#670626',
      createdAt: '2026-12-12T12:00:00Z',
    },
    {
      id: 12,
      slug: 'silver-surfer',
      name: 'Silver Surfer',
      subtitle: 'Matte',
      categorySlug: 'dc',
      priceInr: 99,
      images: ['/uploads/surfer.jpg'],
      isTrending: false,
      isBestseller: false,
      popularityScore: 100,
      cardAccentColor: '#670626',
      createdAt: '2026-12-12T11:00:00Z',
    },
  ];

  const perCat = getLatestSkinPerCategory(cats, prods);
  assert.equal(perCat[0].latestProduct?.name, 'Tokyo Ghoul');
  assert.equal(perCat[1].latestProduct?.name, 'Silver Surfer');
  assert.equal(perCat[2].latestProduct, null);

  const soldCounts = computeProductSoldCounts([
    { orderStatus: 'confirmed', items: [{ productId: 12, quantity: 5 }, { productId: 10, quantity: 2 }] },
    { orderStatus: 'cancelled', items: [{ productId: 11, quantity: 99 }] },
    { orderStatus: 'shipped', items: [{ productId: 0, quantity: 10, isCustom: true }] },
  ]);
  assert.deepEqual(soldCounts, { 12: 5, 10: 2 });

  const showcaseWithSales = getMostSoldShowcaseProducts(prods, soldCounts, 4);
  assert.equal(showcaseWithSales[0].product.name, 'Silver Surfer');
  assert.equal(showcaseWithSales[0].soldCount, 5);
  assert.equal(showcaseWithSales[1].product.name, 'Naruto');
  assert.equal(showcaseWithSales[1].soldCount, 2);
  assert.equal(showcaseWithSales[2].product.name, 'Tokyo Ghoul');
  assert.equal(showcaseWithSales[2].soldCount, 0);

  const showcaseNoSales = getMostSoldShowcaseProducts(prods, {}, 4);
  assert.equal(showcaseNoSales.length, 3);
  assert.equal(showcaseNoSales[0].product.name, 'Tokyo Ghoul');
});

test('detectDualCardBoxes locates top and bottom skins on a dual-skin sheet', () => {
  const width = 400;
  const height = 800;
  const rgba = new Uint8Array(width * height * 4);
  // White plaster-like background (238, 236, 232)
  for (let i = 0; i < rgba.length; i += 4) {
    rgba[i] = 238;
    rgba[i + 1] = 236;
    rgba[i + 2] = 232;
    rgba[i + 3] = 255;
  }
  const paintCard = (x0: number, y0: number, cw: number, ch: number, rgb: [number, number, number]) => {
    for (let y = y0; y < y0 + ch; y++) {
      for (let x = x0; x < x0 + cw; x++) {
        const idx = (y * width + x) * 4;
        rgba[idx] = rgb[0];
        rgba[idx + 1] = rgb[1];
        rgba[idx + 2] = rgb[2];
      }
    }
  };
  paintCard(55, 160, 290, 184, [15, 110, 165]);
  paintCard(55, 420, 290, 184, [18, 24, 30]);

  const { frontBox, backBox } = detectDualCardBoxes(rgba, width, height);
  assert.ok(frontBox.x >= 55 && frontBox.x <= 62);
  assert.ok(frontBox.y >= 160 && frontBox.y <= 166);
  assert.ok(frontBox.width >= 278 && frontBox.width <= 290);
  assert.ok(backBox.y >= 420 && backBox.y <= 426);
  assert.ok(backBox.width >= 278 && backBox.width <= 290);
});

test('createMemoryDb persists products and deletions across reloads', async () => {
  const fs = await import('node:fs');
  const os = await import('node:os');
  const path = await import('node:path');
  const { eq } = await import('drizzle-orm');
  const { createMemoryDb } = await import('../db/memory');
  const { products } = await import('../db/schema');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tapdilli-db-test-'));
  const dbPath = path.join(tmpDir, 'db.json');

  try {
    const db1 = createMemoryDb(dbPath);
    await db1.insert(products).values([
      {
        slug: 'keep-skin',
        name: 'Keep Skin',
        subtitle: 'Matte',
        description: 'Desc',
        categorySlug: 'anime',
        priceInr: 99,
        images: ['/uploads/a.jpg'],
        variants: ['Full Cover'],
      },
      {
        slug: 'delete-skin',
        name: 'Delete Skin',
        subtitle: 'Matte',
        description: 'Desc',
        categorySlug: 'anime',
        priceInr: 99,
        images: ['/uploads/b.jpg'],
        variants: ['Full Cover'],
      },
    ]);

    const deleted = await db1
      .delete(products)
      .where(eq(products.slug, 'delete-skin'))
      .returning({ id: products.id, slug: products.slug });
    assert.equal(deleted.length, 1);
    assert.equal(deleted[0].slug, 'delete-skin');

    const db2 = createMemoryDb(dbPath);
    const rows = await db2.select().from(products);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].slug, 'keep-skin');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('tiered shipping calculates Delhi ₹49, Delhi NCR ₹69, and Other States ₹99 accurately', () => {
  const delhiZone = inferShippingZone({
    state: 'Delhi',
    city: 'New Delhi',
    pinCode: '110016',
  });
  assert.equal(delhiZone, 'delhi');
  assert.equal(getShippingFeeForZone(delhiZone, 49), 49);

  const ncrZoneNoida = inferShippingZone({
    state: 'Uttar Pradesh',
    city: 'Noida',
    pinCode: '201301',
  });
  assert.equal(ncrZoneNoida, 'delhi_ncr');
  assert.equal(getShippingFeeForZone(ncrZoneNoida, 49), 69);

  const ncrZoneGurugram = inferShippingZone({
    state: 'Haryana',
    city: 'Gurugram',
    pinCode: '122001',
  });
  assert.equal(ncrZoneGurugram, 'delhi_ncr');
  assert.equal(getShippingFeeForZone(ncrZoneGurugram, 49), 69);

  const otherZoneMumbai = inferShippingZone({
    state: 'Maharashtra',
    city: 'Mumbai',
    pinCode: '400001',
  });
  assert.equal(otherZoneMumbai, 'other_states');
  assert.equal(getShippingFeeForZone(otherZoneMumbai, 49), 99);

  const otherTotals = calculateCartTotals(
    [{ priceInr: 99, quantity: 1 }],
    getShippingFeeForZone(otherZoneMumbai, 49),
    399,
    null,
  );
  assert.equal(otherTotals.shippingInr, 99);
  assert.equal(otherTotals.totalInr, 198);
});



