export interface SeedCategory {
  slug: string;
  name: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface SeedProduct {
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
}

export const DRIVE_CATEGORIES: SeedCategory[] = [
  {
    "slug": "anime",
    "name": "Anime & Manga",
    "description": "Matched front-and-back anime collector skins crafted in 0.18mm matte vinyl.",
    "imageUrl": "/uploads/catalog/s06_front.jpg",
    "sortOrder": 1
  },
  {
    "slug": "cinema",
    "name": "Cinema & TV",
    "description": "Cult film ID cards, superhero duos, and iconic series scenes for daily tap.",
    "imageUrl": "/uploads/catalog/s70_front.jpg",
    "sortOrder": 2
  },
  {
    "slug": "music",
    "name": "Music & Icons",
    "description": "Album-inspired wraps, artist tributes, and vintage vinyl aesthetics.",
    "imageUrl": "/uploads/catalog/s46_front.jpg",
    "sortOrder": 3
  },
  {
    "slug": "pop",
    "name": "Desi Pop & Y2K",
    "description": "Bilingual typography, Y2K Sanrio drops, football legends, and viral meme packs.",
    "imageUrl": "/uploads/catalog/s36_front.jpg",
    "sortOrder": 4
  },
  {
    "slug": "stealth",
    "name": "Cars, Gaming & Luxe",
    "description": "Supercars, Amex stealth finishes, GTA drops, and dark collector editions.",
    "imageUrl": "/uploads/catalog/s17_front.jpg",
    "sortOrder": 5
  }
];

export const DRIVE_PRODUCTS: SeedProduct[] = [
  {
    "slug": "gojo-infinity-duo",
    "name": "Gojo Infinity",
    "subtitle": "Six Eyes Blueprint & Hollow Blue Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "anime",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s06_front.jpg",
      "/uploads/catalog/s06_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s06_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 75,
    "badge": "Bestseller",
    "isTrending": true,
    "isBestseller": true,
    "isNewArrival": true,
    "popularityScore": 240,
    "cardAccentColor": "#0C4A6E"
  },
  {
    "slug": "berserk-eclipse-duo",
    "name": "Berserk Eclipse",
    "subtitle": "Golden Meadow & Crimson Eclipse Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "anime",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s09_front.jpg",
      "/uploads/catalog/s09_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s09_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 62,
    "badge": "Bestseller",
    "isTrending": true,
    "isBestseller": true,
    "isNewArrival": false,
    "popularityScore": 225,
    "cardAccentColor": "#7F1D1D"
  },
  {
    "slug": "bleach-soul-reaper-duo",
    "name": "Bleach Soul Reaper",
    "subtitle": "Ichigo Manga & Zangetsu Slash Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "anime",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s01_front.jpg",
      "/uploads/catalog/s01_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s01_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 55,
    "badge": "New Arrival",
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": true,
    "popularityScore": 185,
    "cardAccentColor": "#EA580C"
  },
  {
    "slug": "minecraft-sunset-cat-duo",
    "name": "Minecraft Sunset Cat",
    "subtitle": "Wide-Eyed Kitty & Pixel Sunset Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s02_front.jpg",
      "/uploads/catalog/s02_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s02_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 64,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": true,
    "popularityScore": 170,
    "cardAccentColor": "#B45309"
  },
  {
    "slug": "clover-carpet-kitten-duo",
    "name": "Clover & Rug Kitten",
    "subtitle": "Meadow Nap & Cozy Rug Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s03_front.jpg",
      "/uploads/catalog/s03_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s03_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 50,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 150,
    "cardAccentColor": "#15803D"
  },
  {
    "slug": "skyline-pyramid-cat-duo",
    "name": "Skyline & Pyramid Cat",
    "subtitle": "Rooftop Void Cat & Giza Silhouette",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s04_front.jpg",
      "/uploads/catalog/s04_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s04_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 48,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 155,
    "cardAccentColor": "#92400E"
  },
  {
    "slug": "happy-pup-chunky-cat-duo",
    "name": "Smiling Pup & Forest Cat",
    "subtitle": "Sunset Smile & Blocky Forest Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s05_front.jpg",
      "/uploads/catalog/s05_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s05_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 52,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 148,
    "cardAccentColor": "#7C2D12"
  },
  {
    "slug": "ronaldo-goat-sunflower-duo",
    "name": "Ronaldo GOAT Sunflower",
    "subtitle": "Golden Hour Suit & GOAT Crown Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s07_front.jpg",
      "/uploads/catalog/s07_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s07_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 66,
    "badge": "Bestseller",
    "isTrending": false,
    "isBestseller": true,
    "isNewArrival": false,
    "popularityScore": 198,
    "cardAccentColor": "#B45309"
  },
  {
    "slug": "silver-surfer-cosmic-duo",
    "name": "Silver Surfer Cosmic",
    "subtitle": "Starfield Glide & Chrome Portrait",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s08_front.jpg",
      "/uploads/catalog/s08_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s08_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 54,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": true,
    "popularityScore": 175,
    "cardAccentColor": "#1E293B"
  },
  {
    "slug": "hitman-agent-47-panther-duo",
    "name": "Agent 47 & Crimson Panther",
    "subtitle": "ICA Classified Dossier & Panther Noir",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s10_front.jpg",
      "/uploads/catalog/s10_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s10_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 58,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 168,
    "cardAccentColor": "#7F1D1D"
  },
  {
    "slug": "damon-salvatore-noir-duo",
    "name": "Damon Salvatore Noir",
    "subtitle": "Mystic Falls Monochrome Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s11_front.jpg",
      "/uploads/catalog/s11_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s11_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 45,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 145,
    "cardAccentColor": "#18181B"
  },
  {
    "slug": "the-office-crew-duo",
    "name": "The Office Scranton",
    "subtitle": "Dunder Mifflin Holiday & Michael Shades",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s12_front.jpg",
      "/uploads/catalog/s12_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s12_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 60,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 164,
    "cardAccentColor": "#3F6212"
  },
  {
    "slug": "iron-man-stark-duo",
    "name": "Tony Stark & Risk",
    "subtitle": "Startup Hustle & Stark Workshop Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s13_front.jpg",
      "/uploads/catalog/s13_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s13_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 50,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 158,
    "cardAccentColor": "#0E7490"
  },
  {
    "slug": "srk-polar-studio-duo",
    "name": "SRK Polar & Studio",
    "subtitle": "Snowy Iconic Pose & Wall Collage",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s14_front.jpg",
      "/uploads/catalog/s14_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s14_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 65,
    "badge": "Bestseller",
    "isTrending": false,
    "isBestseller": true,
    "isNewArrival": false,
    "popularityScore": 194,
    "cardAccentColor": "#0369A1"
  },
  {
    "slug": "travis-drake-studio-duo",
    "name": "Travis & Drake Studio",
    "subtitle": "Monochrome Glove & Late Night Booth",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "music",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s15_front.jpg",
      "/uploads/catalog/s15_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s15_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 57,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 172,
    "cardAccentColor": "#27272A"
  },
  {
    "slug": "blue-lock-isagi-duo",
    "name": "Blue Lock Isagi",
    "subtitle": "Egoist Aura & Bastard Munchen Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "anime",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s16_front.jpg",
      "/uploads/catalog/s16_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s16_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 63,
    "badge": "Trending",
    "isTrending": true,
    "isBestseller": false,
    "isNewArrival": true,
    "popularityScore": 205,
    "cardAccentColor": "#1D4ED8"
  },
  {
    "slug": "synthwave-supra-gtr-duo",
    "name": "Synthwave Supra & GT-R",
    "subtitle": "Neon Grid Midnight & Pastel Sky Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "stealth",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s17_front.jpg",
      "/uploads/catalog/s17_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s17_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 70,
    "badge": "Trending",
    "isTrending": true,
    "isBestseller": false,
    "isNewArrival": true,
    "popularityScore": 200,
    "cardAccentColor": "#6D28D9"
  },
  {
    "slug": "naruto-akatsuki-team7-duo",
    "name": "Naruto & Akatsuki",
    "subtitle": "Red Cloud Lineup & Team 7 Manga",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "anime",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s18_front.jpg",
      "/uploads/catalog/s18_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s18_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 72,
    "badge": "Bestseller",
    "isTrending": false,
    "isBestseller": true,
    "isNewArrival": false,
    "popularityScore": 215,
    "cardAccentColor": "#991B1B"
  },
  {
    "slug": "ronaldo-number-7-duo",
    "name": "Cristiano Ronaldo #7",
    "subtitle": "Glove Portrait & Red #7 Jersey Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s19_front.jpg",
      "/uploads/catalog/s19_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s19_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 60,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 176,
    "cardAccentColor": "#991B1B"
  },
  {
    "slug": "bitch-no-way-desi-duo",
    "name": "Desi Pop \"No Way\"",
    "subtitle": "Devanagari Pop Type Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s31_front.jpg",
      "/uploads/catalog/s31_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s31_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 60,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 165,
    "cardAccentColor": "#9D174D"
  },
  {
    "slug": "hello-kitty-blush-plaid-duo",
    "name": "Hello Kitty Blush Plaid",
    "subtitle": "Plaid Bear Bow & Pink Stars Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s33_front.jpg",
      "/uploads/catalog/s33_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s33_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 55,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": true,
    "popularityScore": 178,
    "cardAccentColor": "#DB2777"
  },
  {
    "slug": "stargirl-pink-stars-duo",
    "name": "Stargirl Neon Stars",
    "subtitle": "Midnight Glow & Pink Starburst Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "music",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s34_front.jpg",
      "/uploads/catalog/s34_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s34_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 58,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 169,
    "cardAccentColor": "#BE185D"
  },
  {
    "slug": "spider-gwen-rose-peace-duo",
    "name": "Spider-Gwen & Miles Rose",
    "subtitle": "Rose Illustration & Peace Sign Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s35_front.jpg",
      "/uploads/catalog/s35_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s35_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 52,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 166,
    "cardAccentColor": "#9F1239"
  },
  {
    "slug": "poo-ki-baddie-desi-duo",
    "name": "Poo Ki Baddie Desi",
    "subtitle": "Blush Mandala & Floral Devanagari Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s36_front.jpg",
      "/uploads/catalog/s36_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s36_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 75,
    "badge": "Bestseller",
    "isTrending": false,
    "isBestseller": true,
    "isNewArrival": true,
    "popularityScore": 208,
    "cardAccentColor": "#BE185D"
  },
  {
    "slug": "diva-leopard-panther-duo",
    "name": "DIVA Leopard & Panther",
    "subtitle": "Wild Leopard Type & Black Panther",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s37_front.jpg",
      "/uploads/catalog/s37_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s37_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 48,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 156,
    "cardAccentColor": "#7F1D1D"
  },
  {
    "slug": "focus-noir-panther-duo",
    "name": "Focus Noir Panther",
    "subtitle": "Dark Panther & Oxblood Statement",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s38_front.jpg",
      "/uploads/catalog/s38_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s38_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 50,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 154,
    "cardAccentColor": "#4B041B"
  },
  {
    "slug": "hello-kitty-leopard-bow-duo",
    "name": "Hello Kitty Leopard Bow",
    "subtitle": "Bold Red Bow & Spotted Kitty Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s39_front.jpg",
      "/uploads/catalog/s39_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s39_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 64,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 180,
    "cardAccentColor": "#991B1B"
  },
  {
    "slug": "tv-girl-ultraviolet-duo",
    "name": "TV Girl Ultraviolet Love",
    "subtitle": "Lovers Rock Crimson & Neon Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "music",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s40_front.jpg",
      "/uploads/catalog/s40_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s40_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 54,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 171,
    "cardAccentColor": "#6D28D9"
  },
  {
    "slug": "500-days-of-summer-duo",
    "name": "500 Days of Summer",
    "subtitle": "Anything’s Possible & Reaching Hands",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s41_front.jpg",
      "/uploads/catalog/s41_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s41_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 52,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 161,
    "cardAccentColor": "#1E40AF"
  },
  {
    "slug": "weeknd-ariana-die-for-you-duo",
    "name": "Weeknd & Ariana Die For You",
    "subtitle": "Remix Gold Poster & Sunset Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "music",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s42_front.jpg",
      "/uploads/catalog/s42_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s42_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 60,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 173,
    "cardAccentColor": "#B45309"
  },
  {
    "slug": "sabrina-carpenter-flag-duo",
    "name": "Sabrina Carpenter Flag",
    "subtitle": "Pink Stripes Glam & Leopard Peace",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "music",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s43_front.jpg",
      "/uploads/catalog/s43_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s43_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 56,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 163,
    "cardAccentColor": "#BE185D"
  },
  {
    "slug": "log-kya-kahenge-desi-duo",
    "name": "Log Kya Kahenge Desi",
    "subtitle": "Retro Desi Bindi Eyes & Mandala",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "pop",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s44_front.jpg",
      "/uploads/catalog/s44_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s44_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 70,
    "badge": "Bestseller",
    "isTrending": false,
    "isBestseller": true,
    "isNewArrival": false,
    "popularityScore": 199,
    "cardAccentColor": "#991B1B"
  },
  {
    "slug": "lana-del-rey-vintage-duo",
    "name": "Lana Del Rey Vintage",
    "subtitle": "Monochrome Glam & Editorial Print",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "music",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s46_front.jpg",
      "/uploads/catalog/s46_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s46_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 65,
    "badge": "New Arrival",
    "isTrending": false,
    "isBestseller": true,
    "isNewArrival": true,
    "popularityScore": 195,
    "cardAccentColor": "#27272A"
  },
  {
    "slug": "fight-club-split-soul-duo",
    "name": "Fight Club Split Identity",
    "subtitle": "Blurred Trinity & Apartment Talk Pair",
    "description": "Matched 2-skin set (1 Front + 1 Back) precision-cut from 0.18mm matte vinyl with bubble-free air-release adhesive and clean removal.",
    "categorySlug": "cinema",
    "priceInr": 99,
    "originalPriceInr": null,
    "images": [
      "/uploads/catalog/s64_front.jpg",
      "/uploads/catalog/s64_back.jpg"
    ],
    "backPreviewImage": "/uploads/catalog/s64_back.jpg",
    "variants": [
      "2-Skin Set (Full Cover)",
      "2-Skin Set (Half Chip)"
    ],
    "inventory": 52,
    "badge": null,
    "isTrending": false,
    "isBestseller": false,
    "isNewArrival": false,
    "popularityScore": 158,
    "cardAccentColor": "#3F3F46"
  }
];
