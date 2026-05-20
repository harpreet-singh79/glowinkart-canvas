import { PrismaClient, ProductStatus, ProductType, CustomizationType } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

loadEnvConfig(process.cwd());

if (!process.env.DIRECT_URL) {
  throw new Error("Missing DIRECT_URL in .env for seed.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL,
  }),
});

const categories = [
  {
    name: "Shop All",
    slug: "shop-all",
    description: "Browse all designs and best-selling products.",
    featuredImageUrl: "https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 1,
  },
  {
    name: "Gods",
    slug: "gods",
    description: "Spiritual and devotional neon and canvas concepts.",
    featuredImageUrl: "https://images.unsplash.com/photo-1545239351-1141bd82e8a6?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 2,
  },
  {
    name: "Cafe",
    slug: "cafe",
    description: "Cafe branding, menu wall art, and neon boards.",
    featuredImageUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 3,
  },
  {
    name: "Cricket",
    slug: "cricket",
    description: "Cricket-themed rooms, jerseys, and custom fan walls.",
    featuredImageUrl: "https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 4,
  },
  {
    name: "Wings",
    slug: "wings",
    description: "Creative wing backdrops and statement decor.",
    featuredImageUrl: "https://images.unsplash.com/photo-1511795409834-432f31197f1d?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 5,
  },
  {
    name: "Table Top",
    slug: "table-top",
    description: "Counter displays and tabletop acrylic light signs.",
    featuredImageUrl: "https://images.unsplash.com/photo-1493666438817-866a91353ca9?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 6,
  },
  {
    name: "Millionaire",
    slug: "millionaire",
    description: "Luxury-themed typography and lifestyle decor.",
    featuredImageUrl: "https://images.unsplash.com/photo-1556740749-887f6717d7e4?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 7,
  },
  {
    name: "Love",
    slug: "love",
    description: "Romantic signs and couple-focused custom prints.",
    featuredImageUrl: "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 8,
  },
  {
    name: "Cars",
    slug: "cars",
    description: "Car art, garage neon, and motorsport walls.",
    featuredImageUrl: "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 9,
  },
  {
    name: "Gaming",
    slug: "gaming",
    description: "RGB gaming room signs and streaming setups.",
    featuredImageUrl: "https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 10,
  },
  {
    name: "Gym",
    slug: "gym",
    description: "Fitness quotes and gym ambiance lighting.",
    featuredImageUrl: "https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 11,
  },
  {
    name: "Kids",
    slug: "kids",
    description: "Fun kids room art and personalized signs.",
    featuredImageUrl: "https://images.unsplash.com/photo-1503919545889-aef636e10ad4?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 12,
  },
  {
    name: "Under 4000",
    slug: "under-4000",
    description: "Budget-friendly picks and value combos.",
    featuredImageUrl: "https://images.unsplash.com/photo-1489515217757-5fd1be406fef?auto=format&fit=crop&w=300&q=80",
    isFeatured: true,
    sortOrder: 13,
  },
  {
    name: "Canvas Art",
    slug: "canvas-art",
    description: "Premium wall canvases for homes, offices, and gifting.",
    featuredImageUrl: "https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?auto=format&fit=crop&w=300&q=80",
    isFeatured: false,
    sortOrder: 30,
  },
  {
    name: "Neon Signs",
    slug: "neon-signs",
    description: "Custom and ready-made neon signs for business and decor.",
    featuredImageUrl: "https://images.unsplash.com/photo-1550684376-efcbd6e3f031?auto=format&fit=crop&w=300&q=80",
    isFeatured: false,
    sortOrder: 31,
  },
];

const products = [
  {
    slug: "running-horses-canvas",
    title: "Running Horses Landscape Canvas",
    description: "High-definition horse landscape print for modern living room walls.",
    productType: ProductType.CANVAS,
    customizationType: CustomizationType.NONE,
    categorySlug: "canvas-art",
    basePrice: 89,
    isFeatured: true,
    images: [
      "https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&w=1200&q=80",
    ],
    variants: [
      { sku: "CAN-HORSE-12X18", title: "12x18 Matte", options: { size: "12x18", material: "matte" }, price: 89, stock: 30, isDefault: true },
      { sku: "CAN-HORSE-18X24", title: "18x24 Framed", options: { size: "18x24", material: "framed" }, price: 129, stock: 20 },
    ],
  },
  {
    slug: "krishna-divine-canvas",
    title: "Divine Krishna Art Canvas",
    description: "Spiritual artwork canvas print with deep color and UV-protected finish.",
    productType: ProductType.CANVAS,
    customizationType: CustomizationType.NONE,
    categorySlug: "canvas-art",
    basePrice: 79,
    isFeatured: true,
    images: [
      "https://images.unsplash.com/photo-1518998053901-5348d3961a04?auto=format&fit=crop&w=1200&q=80",
    ],
    variants: [
      { sku: "CAN-KRS-12X18", title: "12x18 Matte", options: { size: "12x18", material: "matte" }, price: 79, stock: 25, isDefault: true },
      { sku: "CAN-KRS-24X36", title: "24x36 Gallery Wrap", options: { size: "24x36", material: "gallery-wrap" }, price: 149, stock: 15 },
    ],
  },
  {
    slug: "family-photo-custom-canvas",
    title: "Family Photo Custom Canvas",
    description: "Upload your image, choose size/material, and get a premium custom canvas print.",
    productType: ProductType.CANVAS,
    customizationType: CustomizationType.CANVAS,
    categorySlug: "canvas-art",
    basePrice: 99,
    isFeatured: true,
    images: [
      "https://images.unsplash.com/photo-1511895426328-dc8714191300?auto=format&fit=crop&w=1200&q=80",
    ],
    variants: [
      { sku: "CAN-CUS-12X18", title: "12x18 Matte", options: { size: "12x18", material: "matte" }, price: 99, stock: 50, isDefault: true },
      { sku: "CAN-CUS-18X24", title: "18x24 Gloss", options: { size: "18x24", material: "gloss" }, price: 139, stock: 40 },
    ],
  },
  {
    slug: "good-vibes-neon-quote",
    title: "Good Vibes Only Neon Quote",
    description: "Ready-to-install warm-white neon quote sign for home studios and cafes.",
    productType: ProductType.NEON,
    customizationType: CustomizationType.NONE,
    categorySlug: "neon-signs",
    basePrice: 159,
    isFeatured: true,
    images: [
      "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80",
    ],
    variants: [
      { sku: "NEO-GV-20", title: "20 inch Warm White", options: { size: "20in", color: "warm-white" }, price: 159, stock: 20, isDefault: true },
      { sku: "NEO-GV-28", title: "28 inch Ice Blue", options: { size: "28in", color: "ice-blue" }, price: 209, stock: 15 },
    ],
  },
  {
    slug: "business-logo-custom-neon",
    title: "Business Logo Custom Neon",
    description: "Create your own logo sign with custom font, color, size, and backing shape.",
    productType: ProductType.NEON,
    customizationType: CustomizationType.NEON,
    categorySlug: "neon-signs",
    basePrice: 249,
    isFeatured: true,
    images: [
      "https://images.unsplash.com/photo-1550684376-efcbd6e3f031?auto=format&fit=crop&w=1200&q=80",
    ],
    variants: [
      { sku: "NEO-LOGO-24", title: "24 inch Standard", options: { size: "24in", backing: "acrylic" }, price: 249, stock: 30, isDefault: true },
      { sku: "NEO-LOGO-36", title: "36 inch Premium", options: { size: "36in", backing: "premium-acrylic" }, price: 349, stock: 20 },
    ],
  },
  {
    slug: "open-24-7-custom-neon",
    title: "OPEN 24/7 Custom Neon",
    description: "Perfect for restaurants and stores. Customize color, style, and dimensions.",
    productType: ProductType.NEON,
    customizationType: CustomizationType.NEON,
    categorySlug: "neon-signs",
    basePrice: 189,
    isFeatured: false,
    images: [
      "https://images.unsplash.com/photo-1532453288672-3a27e9be9efd?auto=format&fit=crop&w=1200&q=80",
    ],
    variants: [
      { sku: "NEO-OPEN-20", title: "20 inch", options: { size: "20in" }, price: 189, stock: 25, isDefault: true },
      { sku: "NEO-OPEN-32", title: "32 inch", options: { size: "32in" }, price: 279, stock: 18 },
    ],
  },
];

async function seed() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        featuredImageUrl: category.featuredImageUrl,
        isFeatured: Boolean(category.isFeatured),
        sortOrder: Number(category.sortOrder) || 0,
      },
      create: category,
    });
  }

  const categoryMap = new Map(
    (await prisma.category.findMany()).map((category) => [category.slug, category.id]),
  );

  for (const product of products) {
    const categoryId = categoryMap.get(product.categorySlug);
    if (!categoryId) continue;

    const upserted = await prisma.product.upsert({
      where: { slug: product.slug },
      update: {
        title: product.title,
        description: product.description,
        categoryId,
        productType: product.productType,
        customizationType: product.customizationType,
        basePrice: product.basePrice,
        status: ProductStatus.ACTIVE,
        isFeatured: product.isFeatured,
      },
      create: {
        slug: product.slug,
        title: product.title,
        description: product.description,
        categoryId,
        productType: product.productType,
        customizationType: product.customizationType,
        basePrice: product.basePrice,
        status: ProductStatus.ACTIVE,
        isFeatured: product.isFeatured,
      },
    });

    await prisma.productImage.deleteMany({ where: { productId: upserted.id } });
    await prisma.productVariant.deleteMany({ where: { productId: upserted.id } });

    await prisma.productImage.createMany({
      data: product.images.map((url, index) => ({
        productId: upserted.id,
        url,
        sortOrder: index,
      })),
    });

    for (const variant of product.variants) {
      await prisma.productVariant.create({
        data: {
          productId: upserted.id,
          sku: variant.sku,
          title: variant.title,
          options: variant.options,
          price: variant.price,
          stock: variant.stock,
          isDefault: Boolean(variant.isDefault),
          isActive: true,
        },
      });
    }
  }

  console.log("Seed complete: categories and products are available.");
}

seed()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
