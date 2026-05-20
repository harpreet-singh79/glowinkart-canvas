type ProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
type ProductType = "CANVAS" | "NEON";
type CustomizationType = "NONE" | "CANVAS" | "NEON";

type ProductImageInput = {
  url: string;
  publicId?: string | null;
  alt?: string | null;
  sortOrder?: number;
};

type ProductVariantInput = {
  sku: string;
  title: string;
  options: Record<string, unknown>;
  price: number;
  compareAtPrice?: number | null;
  stock?: number;
  isDefault?: boolean;
  isActive?: boolean;
};

export type ProductCreateInput = {
  categoryId: string;
  title: string;
  slug: string;
  description?: string | null;
  productType: ProductType;
  customizationType?: CustomizationType;
  customizationConfig?: Record<string, unknown> | null;
  basePrice: number;
  compareAtPrice?: number | null;
  status?: ProductStatus;
  isFeatured?: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  images?: ProductImageInput[];
  variants?: ProductVariantInput[];
};

const ALLOWED_PRODUCT_TYPES = new Set(["CANVAS", "NEON"]);
const ALLOWED_CUSTOMIZATION_TYPES = new Set(["NONE", "CANVAS", "NEON"]);
const ALLOWED_STATUS = new Set(["DRAFT", "ACTIVE", "ARCHIVED"]);

export function parseProductCreateInput(payload: unknown): ProductCreateInput {
  if (!payload || typeof payload !== "object") {
    throw new Error("Invalid payload.");
  }

  const input = payload as Record<string, unknown>;

  const categoryId = asString(input.categoryId, "categoryId");
  const title = asString(input.title, "title");
  const slug = asString(input.slug, "slug").toLowerCase();
  const productType = asString(input.productType, "productType").toUpperCase();
  const customizationType = (input.customizationType ? asString(input.customizationType, "customizationType").toUpperCase() : "NONE");
  const basePrice = asNumber(input.basePrice, "basePrice");

  if (!ALLOWED_PRODUCT_TYPES.has(productType)) {
    throw new Error("productType must be CANVAS or NEON.");
  }
  if (!ALLOWED_CUSTOMIZATION_TYPES.has(customizationType)) {
    throw new Error("customizationType must be NONE, CANVAS, or NEON.");
  }

  const statusValue = input.status ? asString(input.status, "status").toUpperCase() : "DRAFT";
  if (!ALLOWED_STATUS.has(statusValue)) {
    throw new Error("status must be DRAFT, ACTIVE, or ARCHIVED.");
  }

  const images = Array.isArray(input.images)
    ? input.images.map((raw, index) => {
        const image = asRecord(raw, `images[${index}]`);
        return {
          url: asString(image.url, `images[${index}].url`),
          publicId: optionalString(image.publicId),
          alt: optionalString(image.alt),
          sortOrder: image.sortOrder == null ? index : asInteger(image.sortOrder, `images[${index}].sortOrder`),
        };
      })
    : [];

  const variants = Array.isArray(input.variants)
    ? input.variants.map((raw, index) => {
        const variant = asRecord(raw, `variants[${index}]`);
        return {
          sku: asString(variant.sku, `variants[${index}].sku`),
          title: asString(variant.title, `variants[${index}].title`),
          options: asRecord(variant.options, `variants[${index}].options`),
          price: asNumber(variant.price, `variants[${index}].price`),
          compareAtPrice: variant.compareAtPrice == null ? null : asNumber(variant.compareAtPrice, `variants[${index}].compareAtPrice`),
          stock: variant.stock == null ? 0 : asInteger(variant.stock, `variants[${index}].stock`),
          isDefault: variant.isDefault == null ? false : asBoolean(variant.isDefault, `variants[${index}].isDefault`),
          isActive: variant.isActive == null ? true : asBoolean(variant.isActive, `variants[${index}].isActive`),
        };
      })
    : [];

  const customizationConfig =
    input.customizationConfig == null ? null : asRecord(input.customizationConfig, "customizationConfig");

  return {
    categoryId,
    title,
    slug,
    description: optionalString(input.description),
    productType: productType as ProductType,
    customizationType: customizationType as CustomizationType,
    customizationConfig,
    basePrice,
    compareAtPrice: input.compareAtPrice == null ? null : asNumber(input.compareAtPrice, "compareAtPrice"),
    status: statusValue as ProductStatus,
    isFeatured: input.isFeatured == null ? false : asBoolean(input.isFeatured, "isFeatured"),
    seoTitle: optionalString(input.seoTitle),
    seoDescription: optionalString(input.seoDescription),
    images,
    variants,
  };
}

function asRecord(value: unknown, field: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${field} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function asString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${field} is required.`);
  }
  return value.trim();
}

function optionalString(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value !== "string") return null;
  const next = value.trim();
  return next.length ? next : null;
}

function asNumber(value: unknown, field: string): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error(`${field} must be a valid non-negative number.`);
  }
  return num;
}

function asInteger(value: unknown, field: string): number {
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw new Error(`${field} must be a non-negative integer.`);
  }
  return num;
}

function asBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${field} must be a boolean.`);
  }
  return value;
}

