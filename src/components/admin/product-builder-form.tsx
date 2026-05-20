"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type CategoryOption = {
  id: string;
  name: string;
  slug: string;
};

type AttributeValue = {
  value: string;
  priceDelta: number;
};

type AttributeGroup = {
  name: string;
  values: AttributeValue[];
};

type GeneratedVariant = {
  sku: string;
  title: string;
  options: Record<string, string>;
  price: number;
  stock: number;
  isDefault: boolean;
};

type ExistingVariant = {
  sku: string;
  title: string;
  options: Record<string, string>;
  price: number;
  stock: number;
  isDefault: boolean;
};

type GalleryImageItem = {
  url: string;
  alt?: string;
  publicId?: string;
};

type CustomizationType = "NONE" | "CANVAS" | "NEON";
type ProductType = "CANVAS" | "NEON";
type ProductStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

type ProductBuilderInitialData = {
  id: string;
  title: string;
  slug: string;
  description: string;
  categoryId: string;
  productType: ProductType;
  customizationType: CustomizationType;
  status: ProductStatus;
  isFeatured: boolean;
  basePrice: number;
  compareAtPrice: number | null;
  imageGallery: GalleryImageItem[];
  customizationConfig: Record<string, unknown>;
  variants: ExistingVariant[];
};

type ProductBuilderFormProps = {
  categories: CategoryOption[];
  mode?: "create" | "edit";
  initialData?: ProductBuilderInitialData;
};

type PricingMap = Record<string, number>;
type CustomerReviewRow = {
  id: string;
  name: string;
  rating: number;
  comment: string;
  isVisible: boolean;
  createdAt?: string;
};

type BuilderDraft = {
  serverDraftId: string | null;
  title: string;
  slug: string;
  slugTouched: boolean;
  description: string;
  categoryId: string;
  productType: ProductType;
  customizationType: CustomizationType;
  status: ProductStatus;
  isFeatured: boolean;
  basePrice: string;
  compareAtPrice: string;
  imageGallery: GalleryImageItem[];
  imageUploadUrl: string;
  stockDefault: string;
  attributes: AttributeGroup[];
  enableUpload: boolean;
  fontList: string;
  colorList: string;
  shapeList: string;
  sizeList: string;
  frameList: string;
  sizeDescriptionText: string;
  shapeDescriptionText: string;
  frameDescriptionText: string;
  fontStyleText: string;
  colorHexText: string;
  sizePriceMap: PricingMap;
  shapePriceMap: PricingMap;
  framePriceMap: PricingMap;
  fontPriceMap: PricingMap;
  colorPriceMap: PricingMap;
  additionalDetailsText: string;
  productReviewsText: string;
  customerReviewRows: CustomerReviewRow[];
  productFaqsText: string;
  customerImagesText: string;
  savedAt: string;
};

function slugify(text: string) {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function safeNumber(value: string | number, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function cartesian<T>(items: T[][]): T[][] {
  if (items.length === 0) return [];
  return items.reduce<T[][]>((acc, current) => acc.flatMap((accItem) => current.map((cur) => [...accItem, cur])), [[]]);
}

function splitCsv(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function normalizeGalleryImageEntry(entry: unknown): GalleryImageItem | null {
  if (typeof entry === "string") {
    const url = entry.trim();
    return url ? { url } : null;
  }
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
  const row = entry as Record<string, unknown>;
  const url = typeof row.url === "string" ? row.url.trim() : "";
  if (!url) return null;
  const alt = typeof row.alt === "string" ? row.alt.trim() : "";
  const publicId = typeof row.publicId === "string" ? row.publicId.trim() : "";
  return {
    url,
    ...(alt ? { alt } : {}),
    ...(publicId ? { publicId } : {}),
  };
}

function arrayFromConfig(config: Record<string, unknown>, key: string, fallback: string) {
  const value = config[key];
  if (!Array.isArray(value)) return fallback;
  return value.map((entry) => String(entry)).join(", ");
}

function boolFromConfig(config: Record<string, unknown>, key: string, fallback: boolean) {
  const value = config[key];
  return typeof value === "boolean" ? value : fallback;
}

function mapFromPricingConfig(
  config: Record<string, unknown>,
  key: "sizes" | "shapes" | "frames" | "fonts" | "colors",
): PricingMap {
  const root =
    config.priceAdjustments && typeof config.priceAdjustments === "object"
      ? (config.priceAdjustments as Record<string, unknown>)
      : {};
  const value = root[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const map: PricingMap = {};
  for (const [entryKey, entryValue] of Object.entries(value as Record<string, unknown>)) {
    const numeric = Number(entryValue);
    map[entryKey] = Number.isFinite(numeric) ? numeric : 0;
  }
  return map;
}

function buildPriceMap(values: string[], source: PricingMap): PricingMap {
  return values.reduce<PricingMap>((acc, value) => {
    acc[value] = Number.isFinite(source[value]) ? source[value] : 0;
    return acc;
  }, {});
}

function textMapFromConfig(
  config: Record<string, unknown>,
  key: "sizeDescriptions" | "shapeDescriptions" | "fontStyles" | "colorHexes",
) {
  const value = config[key];
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const map: Record<string, string> = {};
  for (const [entryKey, entryValue] of Object.entries(value as Record<string, unknown>)) {
    const normalizedValue = String(entryValue ?? "").trim();
    if (!normalizedValue) continue;
    map[entryKey] = normalizedValue;
  }
  return map;
}

function neonSizeConstraintsFromConfig(config: Record<string, unknown>) {
  const value = config.neonSizeConstraints;
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const constraints: Record<string, { maxLines: number; maxCharsPerLine: number }> = {};

  for (const [size, raw] of Object.entries(value as Record<string, unknown>)) {
    if (!size || !raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const row = raw as Record<string, unknown>;
    const maxLines = Number(row.maxLines);
    const maxCharsPerLine = Number(row.maxCharsPerLine);
    if (!Number.isFinite(maxLines) || maxLines < 1 || !Number.isFinite(maxCharsPerLine) || maxCharsPerLine < 1) continue;
    constraints[size] = { maxLines: Math.trunc(maxLines), maxCharsPerLine: Math.trunc(maxCharsPerLine) };
  }

  return constraints;
}

function additionalDetailsFromConfig(config: Record<string, unknown>) {
  const value = config.additionalDetails;
  if (!Array.isArray(value)) return "";
  const rows: string[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const label = String(row.label ?? row.title ?? "").trim();
    const detailValue = String(row.value ?? row.content ?? "").trim();
    if (!label || !detailValue) continue;
    rows.push(`${label}|${detailValue}`);
  }
  return rows.join("\n");
}

function reviewsFromConfig(config: Record<string, unknown>) {
  const value = config.reviews;
  if (!Array.isArray(value)) return "";
  const rows: string[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const name = String(row.name ?? "Customer").trim() || "Customer";
    const rating = Math.min(5, Math.max(1, Math.trunc(Number(row.rating) || 5)));
    const comment = String(row.comment ?? row.text ?? "").trim();
    if (!comment) continue;
    rows.push(`${name}|${rating}|${comment}`);
  }
  return rows.join("\n");
}

function productFaqsFromConfig(config: Record<string, unknown>) {
  const value = config.productFaqs;
  if (!Array.isArray(value)) return "";
  const rows: string[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const question = String(row.question ?? "").trim();
    const answer = String(row.answer ?? "").trim();
    if (!question || !answer) continue;
    rows.push(`${question}|${answer}`);
  }
  return rows.join("\n");
}

function customerImagesFromConfig(config: Record<string, unknown>) {
  const value = config.customerImages;
  if (!Array.isArray(value)) return "";
  const rows: string[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const row = entry as Record<string, unknown>;
    const imageUrl = String(row.imageUrl ?? row.url ?? "").trim();
    const customerName = String(row.customerName ?? row.name ?? "").trim();
    if (!imageUrl) continue;
    rows.push(customerName ? `${imageUrl}|${customerName}` : `${imageUrl}|`);
  }
  return rows.join("\n");
}

function customerReviewRowsFromConfig(config: Record<string, unknown>): CustomerReviewRow[] {
  const value = config.customerReviewSubmissions;
  if (!Array.isArray(value)) return [];
  const rows: CustomerReviewRow[] = [];
  value.forEach((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return;
    const row = entry as Record<string, unknown>;
    const comment = String(row.comment ?? "").trim();
    if (!comment) return;
    rows.push({
      id: String(row.id ?? `review-${index + 1}`),
      name: String(row.name ?? "Customer").trim() || "Customer",
      rating: Math.min(5, Math.max(1, Math.trunc(Number(row.rating) || 5))),
      comment,
      isVisible: Boolean(row.isVisible),
      createdAt: String(row.createdAt ?? "").trim() || undefined,
    });
  });
  return rows;
}

function mergeCustomerReviewRows(serverRows: CustomerReviewRow[], draftRows: CustomerReviewRow[]) {
  if (draftRows.length === 0) return serverRows;
  const map = new Map<string, CustomerReviewRow>();
  for (const row of serverRows) map.set(row.id, row);
  for (const row of draftRows) map.set(row.id, row);
  return Array.from(map.values()).sort((a, b) => {
    const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
    const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
    return bTime - aTime;
  });
}

function parseAdditionalDetailsText(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawLabel, ...rest] = line.split("|");
      return {
        label: rawLabel?.trim() ?? "",
        value: rest.join("|").trim(),
      };
    })
    .filter((entry) => entry.label && entry.value);
}

function parseReviewsText(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawName, rawRating, ...rest] = line.split("|");
      const name = rawName?.trim() || "Customer";
      const rating = Math.min(5, Math.max(1, Math.trunc(Number(rawRating) || 5)));
      const comment = rest.join("|").trim();
      return { name, rating, comment };
    })
    .filter((entry) => entry.comment);
}

function parseProductFaqsText(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawQuestion, ...rest] = line.split("|");
      return {
        question: rawQuestion?.trim() ?? "",
        answer: rest.join("|").trim(),
      };
    })
    .filter((entry) => entry.question && entry.answer);
}

function parseCustomerImagesText(value: string) {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [rawUrl, ...rest] = line.split("|");
      const imageUrl = rawUrl?.trim() ?? "";
      const customerName = rest.join("|").trim();
      return {
        imageUrl,
        customerName: customerName || undefined,
      };
    })
    .filter((entry) => entry.imageUrl);
}

function mapToMultiline(map: Record<string, string>) {
  return Object.entries(map)
    .map(([key, value]) => `${key}|${value}`)
    .join("\n");
}

function mapToNeonSizeConstraints(map: Record<string, { maxLines: number; maxCharsPerLine: number }>) {
  return Object.entries(map)
    .map(([key, value]) => `${key}|${value.maxLines}|${value.maxCharsPerLine}`)
    .join("\n");
}

function normalizeAdminNeonSizeKey(value: string): string {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/inches?/g, "in")
    .replace(/\"|\'/g, "")
    .replace(/in$/, "")
    .replace(/\D+/g, "");
}

function parseNeonSizeConstraintsText(value: string, allowedSizes?: string[]) {
  const constraints: Record<string, { maxLines: number; maxCharsPerLine: number }> = {};
  const allowed = allowedSizes ? new Set(allowedSizes.map(normalizeAdminNeonSizeKey)) : null;

  for (const line of value.split("\n")) {
    const raw = line.trim();
    if (!raw) continue;
    const parts = raw.split("|").map((part) => part.trim());
    if (parts.length < 3) continue;

    const fullSize = parts[0];
    const normalizedSize = normalizeAdminNeonSizeKey(fullSize);
    if (!normalizedSize) continue;
    if (allowed && !allowed.has(normalizedSize)) continue;

    const maxLines = Number(parts[1]);
    const maxCharsPerLine = Number(parts[2]);
    if (!Number.isFinite(maxLines) || maxLines < 1 || !Number.isFinite(maxCharsPerLine) || maxCharsPerLine < 1) continue;

    constraints[normalizedSize] = { maxLines: Math.trunc(maxLines), maxCharsPerLine: Math.trunc(maxCharsPerLine) };
  }
  return constraints;
}

function multilineToMap(value: string, allowedValues?: string[]) {
  const allowed = allowedValues ? new Set(allowedValues) : null;
  const map: Record<string, string> = {};
  for (const row of value.split("\n")) {
    const line = row.trim();
    if (!line) continue;
    const [rawKey, ...rawValueParts] = line.split("|");
    const key = rawKey?.trim();
    const text = rawValueParts.join("|").trim();
    if (!key || !text) continue;
    if (allowed && !allowed.has(key)) continue;
    map[key] = text;
  }
  return map;
}

function csvToItems(value: string) {
  return splitCsv(value);
}

function itemsToCsv(items: string[]) {
  return items
    .map((entry) => entry.trim())
    .filter(Boolean)
    .join(", ");
}

function updateCsvItem(csv: string, index: number, nextValue: string) {
  const items = csvToItems(csv);
  if (index < 0 || index >= items.length) return csv;
  items[index] = nextValue.trim();
  return itemsToCsv(items);
}

function addCsvItem(csv: string, nextValue: string) {
  const items = csvToItems(csv);
  const normalized = nextValue.trim();
  if (!normalized) return csv;
  if (!items.includes(normalized)) items.push(normalized);
  return itemsToCsv(items);
}

function removeCsvItem(csv: string, index: number) {
  const items = csvToItems(csv);
  if (index < 0 || index >= items.length) return csv;
  items.splice(index, 1);
  return itemsToCsv(items);
}

function deriveAttributesFromVariants(variants: ExistingVariant[], basePrice: number): AttributeGroup[] {
  if (!variants.length) {
    return [
      {
        name: "size",
        values: [{ value: "12x18", priceDelta: 0 }],
      },
    ];
  }

  const optionKeys = Array.from(
    new Set(variants.flatMap((variant) => Object.keys(variant.options ?? {}).filter(Boolean))),
  );

  if (optionKeys.length === 0) {
    return [
      {
        name: "variant",
        values: variants.map((variant) => ({
          value: variant.title,
          priceDelta: Number((variant.price - basePrice).toFixed(2)),
        })),
      },
    ];
  }

  return optionKeys.map((key) => {
    const map = new Map<string, number>();
    variants.forEach((variant) => {
      const raw = variant.options[key];
      if (!raw) return;
      const value = String(raw);
      const delta = Number((variant.price - basePrice).toFixed(2));
      if (!map.has(value)) {
        map.set(value, delta);
      }
    });

    return {
      name: key,
      values: Array.from(map.entries()).map(([value, priceDelta]) => ({ value, priceDelta })),
    };
  });
}

export function ProductBuilderForm({ categories, mode = "create", initialData }: ProductBuilderFormProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [serverDraftId, setServerDraftId] = useState<string | null>(initialData?.id ?? null);

  const [title, setTitle] = useState(initialData?.title ?? "");
  const [slug, setSlug] = useState(initialData?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialData?.slug));
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [categoryId, setCategoryId] = useState(initialData?.categoryId ?? categories[0]?.id ?? "");
  const [productType, setProductType] = useState<ProductType>(initialData?.productType ?? "CANVAS");
  const [customizationType, setCustomizationType] = useState<CustomizationType>(initialData?.customizationType ?? "NONE");
  const [status, setStatus] = useState<ProductStatus>(initialData?.status ?? "DRAFT");
  const [isFeatured, setIsFeatured] = useState(initialData?.isFeatured ?? false);
  const [basePrice, setBasePrice] = useState(String(initialData?.basePrice ?? 99));
  const [compareAtPrice, setCompareAtPrice] = useState(initialData?.compareAtPrice == null ? "" : String(initialData.compareAtPrice));
  const [imageGallery, setImageGallery] = useState<GalleryImageItem[]>(
    (initialData?.imageGallery ?? []).map((entry) => normalizeGalleryImageEntry(entry)).filter((entry): entry is GalleryImageItem => Boolean(entry)),
  );
  const [imageUploadUrl, setImageUploadUrl] = useState("");
  const [imagesUploading, setImagesUploading] = useState(false);
  const [customerImagesUploading, setCustomerImagesUploading] = useState(false);
  const [draggedImageIndex, setDraggedImageIndex] = useState<number | null>(null);
  const [dragOverImageIndex, setDragOverImageIndex] = useState<number | null>(null);
  const [stockDefault, setStockDefault] = useState(String(initialData?.variants?.[0]?.stock ?? 20));
  const isCustomProduct = customizationType !== "NONE";
  const neonPreviewMode =
    productType === "NEON" && customizationType === "NONE"
      ? "Image-by-Color Preview"
      : productType === "NEON" && customizationType === "NEON"
        ? "Live Custom Neon Preview"
        : "Standard Gallery Preview";
  const neonPreviewHint =
    productType === "NEON" && customizationType === "NONE"
      ? "Use image alt/publicId tags like [color:Hot Pink] to map color selections to gallery images."
      : productType === "NEON" && customizationType === "NEON"
        ? "Customers see the dynamic neon text renderer (font, color, size, shape) in real time."
        : "Regular gallery preview is used.";

  const [attributes, setAttributes] = useState<AttributeGroup[]>(
    initialData ? deriveAttributesFromVariants(initialData.variants, initialData.basePrice) : [{ name: "size", values: [{ value: "12x18", priceDelta: 0 }] }],
  );

  const initialConfig = initialData?.customizationConfig ?? {};
  const [enableUpload, setEnableUpload] = useState(boolFromConfig(initialConfig, "allowUpload", true));
  const [fontList, setFontList] = useState(arrayFromConfig(initialConfig, "fonts", "Signature, Amanda, NeoTokyo"));
  const [colorList, setColorList] = useState(arrayFromConfig(initialConfig, "colors", "Hot Pink, Electric Blue, Warm White"));
  const [shapeList, setShapeList] = useState(arrayFromConfig(initialConfig, "shapes", "Rectangle, Cut to shape, Circle"));
  const [sizeList, setSizeList] = useState(arrayFromConfig(initialConfig, "sizes", "12, 18, 24, 30, 36"));
  const [frameList, setFrameList] = useState(arrayFromConfig(initialConfig, "frames", "Without Frame (Rolled), Stretched Canvas, Black Frame"));
  const [sizeDescriptionText, setSizeDescriptionText] = useState(
    mapToMultiline(textMapFromConfig(initialConfig, "sizeDescriptions")),
  );
  const [shapeDescriptionText, setShapeDescriptionText] = useState(
    mapToMultiline(textMapFromConfig(initialConfig, "shapeDescriptions")),
  );
  const [frameDescriptionText, setFrameDescriptionText] = useState(
    mapToMultiline(textMapFromConfig(initialConfig, "frameDescriptions")),
  );
  const [fontStyleText, setFontStyleText] = useState(
    mapToMultiline(textMapFromConfig(initialConfig, "fontStyles")),
  );
  const [colorHexText, setColorHexText] = useState(
    mapToMultiline(textMapFromConfig(initialConfig, "colorHexes")),
  );
  const [neonSizeConstraintsText, setNeonSizeConstraintsText] = useState(
    mapToNeonSizeConstraints(neonSizeConstraintsFromConfig(initialConfig)),
  );
  const [sizePriceMap, setSizePriceMap] = useState<PricingMap>(mapFromPricingConfig(initialConfig, "sizes"));
  const [shapePriceMap, setShapePriceMap] = useState<PricingMap>(mapFromPricingConfig(initialConfig, "shapes"));
  const [framePriceMap, setFramePriceMap] = useState<PricingMap>(mapFromPricingConfig(initialConfig, "frames"));
  const [fontPriceMap, setFontPriceMap] = useState<PricingMap>(mapFromPricingConfig(initialConfig, "fonts"));
  const [colorPriceMap, setColorPriceMap] = useState<PricingMap>(mapFromPricingConfig(initialConfig, "colors"));
  const [additionalDetailsText, setAdditionalDetailsText] = useState(additionalDetailsFromConfig(initialConfig));
  const [productReviewsText, setProductReviewsText] = useState(reviewsFromConfig(initialConfig));
  const [customerReviewRows, setCustomerReviewRows] = useState<CustomerReviewRow[]>(customerReviewRowsFromConfig(initialConfig));
  const [productFaqsText, setProductFaqsText] = useState(productFaqsFromConfig(initialConfig));
  const [customerImagesText, setCustomerImagesText] = useState(customerImagesFromConfig(initialConfig));

  const draftKey = useMemo(
    () => `product-builder-draft:${mode}:${initialData?.id ?? "new"}`,
    [initialData?.id, mode],
  );

  const generatedVariants = useMemo<GeneratedVariant[]>(() => {
    if (isCustomProduct) {
      return [];
    }
    const normalized = attributes
      .map((group) => ({
        name: group.name.trim(),
        values: group.values.filter((entry) => entry.value.trim().length > 0),
      }))
      .filter((group) => group.name.length > 0 && group.values.length > 0);

    const base = safeNumber(basePrice, 0);
    if (normalized.length === 0) {
      return [
        {
          sku: `${slugify(slug || title || "product")}-base`.toUpperCase(),
          title: "Default",
          options: {},
          price: base,
          stock: Math.max(0, Math.trunc(safeNumber(stockDefault, 0))),
          isDefault: true,
        },
      ];
    }

    const optionsMatrix = cartesian(normalized.map((group) => group.values.map((value) => ({ group: group.name, ...value }))));
    return optionsMatrix.map((optionSet, index) => {
      const options: Record<string, string> = {};
      let price = base;
      optionSet.forEach((entry) => {
        options[entry.group] = entry.value;
        price += entry.priceDelta;
      });

      const titleText = optionSet.map((entry) => entry.value).join(" / ");
      const skuSuffix = optionSet
        .map((entry) => entry.value.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase())
        .join("-");

      return {
        sku: `${slugify(slug || title || "product").toUpperCase()}-${skuSuffix || "BASE"}-${index + 1}`,
        title: titleText || "Default",
        options,
        price: Math.max(0, Number(price.toFixed(2))),
        stock: Math.max(0, Math.trunc(safeNumber(stockDefault, 0))),
        isDefault: index === 0,
      };
    });
  }, [attributes, basePrice, isCustomProduct, slug, stockDefault, title]);

  const customizationConfig = useMemo(() => {
    const additionalDetails = parseAdditionalDetailsText(additionalDetailsText);
    const reviews = parseReviewsText(productReviewsText);
    const productFaqs = parseProductFaqsText(productFaqsText);
    const customerImages = parseCustomerImagesText(customerImagesText);

    const base = {
      allowUpload: enableUpload,
      instructionsEnabled: true,
      additionalDetails,
      reviews,
      customerReviewSubmissions: customerReviewRows,
      productFaqs,
      customerImages,
    };

    if (customizationType === "CANVAS") {
      const shapes = splitCsv(shapeList);
      const sizes = splitCsv(sizeList);
      const frames = splitCsv(frameList);
      return {
        ...base,
        shapes,
        sizes,
        frames,
        sizeDescriptions: multilineToMap(sizeDescriptionText, sizes),
        shapeDescriptions: multilineToMap(shapeDescriptionText, shapes),
        frameDescriptions: multilineToMap(frameDescriptionText, frames),
        priceAdjustments: {
          shapes: buildPriceMap(shapes, shapePriceMap),
          sizes: buildPriceMap(sizes, sizePriceMap),
          frames: buildPriceMap(frames, framePriceMap),
        },
      };
    }

    if (customizationType === "NEON") {
      const fonts = splitCsv(fontList);
      const colors = splitCsv(colorList);
      const shapes = splitCsv(shapeList);
      const sizes = splitCsv(sizeList);
      return {
        ...base,
        fonts,
        colors,
        shapes,
        sizes,
        sizeDescriptions: multilineToMap(sizeDescriptionText, sizes),
        shapeDescriptions: multilineToMap(shapeDescriptionText, shapes),
        fontStyles: multilineToMap(fontStyleText, fonts),
        colorHexes: multilineToMap(colorHexText, colors),
        neonSizeConstraints: parseNeonSizeConstraintsText(neonSizeConstraintsText, sizes),
        priceAdjustments: {
          fonts: buildPriceMap(fonts, fontPriceMap),
          colors: buildPriceMap(colors, colorPriceMap),
          shapes: buildPriceMap(shapes, shapePriceMap),
          sizes: buildPriceMap(sizes, sizePriceMap),
        },
      };
    }

    return base;
  }, [
    additionalDetailsText,
    colorList,
    customerImagesText,
    customerReviewRows,
    colorPriceMap,
    customizationType,
    enableUpload,
    fontList,
    fontPriceMap,
    frameList,
    framePriceMap,
    shapeList,
    shapePriceMap,
    sizeList,
    productFaqsText,
    productReviewsText,
    sizeDescriptionText,
    frameDescriptionText,
    sizePriceMap,
    fontStyleText,
    colorHexText,
    shapeDescriptionText,
  ]);

  const sizeItems = useMemo(() => splitCsv(sizeList), [sizeList]);
  const shapeItems = useMemo(() => splitCsv(shapeList), [shapeList]);
  const frameItems = useMemo(() => splitCsv(frameList), [frameList]);
  const fontItems = useMemo(() => splitCsv(fontList), [fontList]);
  const colorItems = useMemo(() => splitCsv(colorList), [colorList]);

  const sizeDescriptionMap = useMemo(
    () => multilineToMap(sizeDescriptionText, sizeItems),
    [sizeDescriptionText, sizeItems],
  );
  const shapeDescriptionMap = useMemo(
    () => multilineToMap(shapeDescriptionText, shapeItems),
    [shapeDescriptionText, shapeItems],
  );
  const frameDescriptionMap = useMemo(
    () => multilineToMap(frameDescriptionText, frameItems),
    [frameDescriptionText, frameItems],
  );
  const fontStyleMap = useMemo(
    () => multilineToMap(fontStyleText, fontItems),
    [fontItems, fontStyleText],
  );
  const colorHexMap = useMemo(
    () => multilineToMap(colorHexText, colorItems),
    [colorHexText, colorItems],
  );

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (!raw) return;
      const draft = JSON.parse(raw) as Partial<BuilderDraft>;
      if (!draft || typeof draft !== "object") return;

      if (typeof draft.title === "string") setTitle(draft.title);
      if (typeof draft.slug === "string") setSlug(draft.slug);
      if (typeof draft.slugTouched === "boolean") setSlugTouched(draft.slugTouched);
      if (typeof draft.description === "string") setDescription(draft.description);
      if (typeof draft.categoryId === "string") setCategoryId(draft.categoryId);
      if (draft.productType === "CANVAS" || draft.productType === "NEON") setProductType(draft.productType);
      if (draft.customizationType === "NONE" || draft.customizationType === "CANVAS" || draft.customizationType === "NEON") setCustomizationType(draft.customizationType);
      if (draft.status === "DRAFT" || draft.status === "ACTIVE" || draft.status === "ARCHIVED") setStatus(draft.status);
      if (typeof draft.isFeatured === "boolean") setIsFeatured(draft.isFeatured);
      if (typeof draft.basePrice === "string") setBasePrice(draft.basePrice);
      if (typeof draft.compareAtPrice === "string") setCompareAtPrice(draft.compareAtPrice);
      if (Array.isArray(draft.imageGallery)) {
        setImageGallery(
          draft.imageGallery
            .map((entry) => normalizeGalleryImageEntry(entry))
            .filter((entry): entry is GalleryImageItem => Boolean(entry)),
        );
      }
      if (typeof draft.imageUploadUrl === "string") setImageUploadUrl(draft.imageUploadUrl);
      if (typeof draft.stockDefault === "string") setStockDefault(draft.stockDefault);
      if (Array.isArray(draft.attributes)) setAttributes(draft.attributes as AttributeGroup[]);
      if (typeof draft.enableUpload === "boolean") setEnableUpload(draft.enableUpload);
      if (typeof draft.fontList === "string") setFontList(draft.fontList);
      if (typeof draft.colorList === "string") setColorList(draft.colorList);
      if (typeof draft.shapeList === "string") setShapeList(draft.shapeList);
      if (typeof draft.sizeList === "string") setSizeList(draft.sizeList);
      if (typeof draft.frameList === "string") setFrameList(draft.frameList);
      if (typeof draft.sizeDescriptionText === "string") setSizeDescriptionText(draft.sizeDescriptionText);
      if (typeof draft.shapeDescriptionText === "string") setShapeDescriptionText(draft.shapeDescriptionText);
      if (typeof draft.frameDescriptionText === "string") setFrameDescriptionText(draft.frameDescriptionText);
      if (typeof draft.fontStyleText === "string") setFontStyleText(draft.fontStyleText);
      if (typeof draft.colorHexText === "string") setColorHexText(draft.colorHexText);
      if (typeof draft.additionalDetailsText === "string") setAdditionalDetailsText(draft.additionalDetailsText);
      if (typeof draft.productReviewsText === "string") setProductReviewsText(draft.productReviewsText);
      if (Array.isArray(draft.customerReviewRows)) {
        const draftRows = (draft.customerReviewRows as CustomerReviewRow[]).filter((row) => row && typeof row === "object");
        setCustomerReviewRows((prev) => mergeCustomerReviewRows(prev, draftRows));
      }
      if (typeof draft.productFaqsText === "string") setProductFaqsText(draft.productFaqsText);
      if (typeof draft.customerImagesText === "string") setCustomerImagesText(draft.customerImagesText);
      if (draft.sizePriceMap && typeof draft.sizePriceMap === "object") setSizePriceMap(draft.sizePriceMap as PricingMap);
      if (draft.shapePriceMap && typeof draft.shapePriceMap === "object") setShapePriceMap(draft.shapePriceMap as PricingMap);
      if (draft.framePriceMap && typeof draft.framePriceMap === "object") setFramePriceMap(draft.framePriceMap as PricingMap);
      if (draft.fontPriceMap && typeof draft.fontPriceMap === "object") setFontPriceMap(draft.fontPriceMap as PricingMap);
      if (draft.colorPriceMap && typeof draft.colorPriceMap === "object") setColorPriceMap(draft.colorPriceMap as PricingMap);
      if (typeof draft.savedAt === "string") setLastSavedAt(draft.savedAt);
      if (typeof draft.serverDraftId === "string" && draft.serverDraftId.length > 0) {
        setServerDraftId(draft.serverDraftId);
      }
    } catch {
      // ignore invalid draft payload
    }
  }, [draftKey]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const now = new Date().toISOString();
        const draft: BuilderDraft = {
          serverDraftId,
          title,
          slug,
          slugTouched,
          description,
          categoryId,
          productType,
          customizationType,
          status,
          isFeatured,
          basePrice,
          compareAtPrice,
          imageGallery,
          imageUploadUrl,
          stockDefault,
          attributes,
          enableUpload,
          fontList,
          colorList,
          shapeList,
          sizeList,
          frameList,
          sizeDescriptionText,
          shapeDescriptionText,
          frameDescriptionText,
          fontStyleText,
          colorHexText,
          additionalDetailsText,
          productReviewsText,
          customerReviewRows,
          productFaqsText,
          customerImagesText,
          sizePriceMap,
          shapePriceMap,
          framePriceMap,
          fontPriceMap,
          colorPriceMap,
          savedAt: now,
        };
        window.localStorage.setItem(draftKey, JSON.stringify(draft));
        setLastSavedAt(now);
      } catch {
        // best-effort draft save
      }
    }, 800);

    return () => window.clearTimeout(timer);
  }, [
    attributes,
    basePrice,
    categoryId,
    colorList,
    compareAtPrice,
    customizationType,
    customerImagesText,
    customerReviewRows,
    description,
    draftKey,
    enableUpload,
    fontList,
    frameList,
    imageGallery,
    imageUploadUrl,
    isFeatured,
    additionalDetailsText,
    productType,
    productFaqsText,
    productReviewsText,
    shapeList,
    sizeList,
    sizeDescriptionText,
    frameDescriptionText,
    fontStyleText,
    colorHexText,
    sizePriceMap,
    slug,
    slugTouched,
    shapeDescriptionText,
    shapePriceMap,
    serverDraftId,
    status,
    stockDefault,
    title,
    framePriceMap,
    fontPriceMap,
    colorPriceMap,
  ]);

  function updateAttributeName(index: number, name: string) {
    setAttributes((prev) => prev.map((group, i) => (i === index ? { ...group, name } : group)));
  }

  function updateAttributeValue(groupIndex: number, valueIndex: number, next: Partial<AttributeValue>) {
    setAttributes((prev) =>
      prev.map((group, i) => {
        if (i !== groupIndex) return group;
        return {
          ...group,
          values: group.values.map((value, j) => (j === valueIndex ? { ...value, ...next } : value)),
        };
      }),
    );
  }

  function addAttributeGroup() {
    setAttributes((prev) => [...prev, { name: "", values: [{ value: "", priceDelta: 0 }] }]);
  }

  function removeAttributeGroup(groupIndex: number) {
    setAttributes((prev) => prev.filter((_, i) => i !== groupIndex));
  }

  function addAttributeValue(groupIndex: number) {
    setAttributes((prev) =>
      prev.map((group, i) =>
        i === groupIndex ? { ...group, values: [...group.values, { value: "", priceDelta: 0 }] } : group,
      ),
    );
  }

  function removeAttributeValue(groupIndex: number, valueIndex: number) {
    setAttributes((prev) =>
      prev.map((group, i) => {
        if (i !== groupIndex) return group;
        return { ...group, values: group.values.filter((_, j) => j !== valueIndex) };
      }),
    );
  }

  function updatePriceMapValue(
    setter: (updater: (prev: PricingMap) => PricingMap) => void,
    key: string,
    nextValue: string,
  ) {
    const parsed = safeNumber(nextValue, 0);
    setter((prev) => ({ ...prev, [key]: parsed }));
  }

  function renamePriceMapKey(
    setter: (updater: (prev: PricingMap) => PricingMap) => void,
    oldKey: string,
    newKey: string,
  ) {
    const oldNormalized = oldKey.trim();
    const newNormalized = newKey.trim();
    setter((prev) => {
      if (!oldNormalized || oldNormalized === newNormalized) return prev;
      const next = { ...prev };
      const existing = next[oldNormalized];
      delete next[oldNormalized];
      if (newNormalized) {
        next[newNormalized] = Number.isFinite(existing) ? existing : 0;
      }
      return next;
    });
  }

  function removePriceMapKey(
    setter: (updater: (prev: PricingMap) => PricingMap) => void,
    key: string,
  ) {
    const normalized = key.trim();
    setter((prev) => {
      if (!normalized || !(normalized in prev)) return prev;
      const next = { ...prev };
      delete next[normalized];
      return next;
    });
  }

  function setTextMapEntry(
    setter: (value: string) => void,
    source: string,
    key: string,
    entryValue: string,
    allowedValues?: string[],
  ) {
    const normalizedKey = key.trim();
    const map = multilineToMap(source, allowedValues);
    if (!normalizedKey) return;
    const nextValue = entryValue.trim();
    if (nextValue) {
      map[normalizedKey] = nextValue;
    } else {
      delete map[normalizedKey];
    }
    setter(mapToMultiline(map));
  }

  function renameTextMapKey(
    setter: (value: string) => void,
    source: string,
    oldKey: string,
    newKey: string,
    allowedValues?: string[],
  ) {
    const oldNormalized = oldKey.trim();
    const newNormalized = newKey.trim();
    if (!oldNormalized || oldNormalized === newNormalized) return;
    const map = multilineToMap(source, allowedValues);
    const existing = map[oldNormalized];
    delete map[oldNormalized];
    if (newNormalized && existing) {
      map[newNormalized] = existing;
    }
    setter(mapToMultiline(map));
  }

  function removeTextMapKey(
    setter: (value: string) => void,
    source: string,
    key: string,
    allowedValues?: string[],
  ) {
    const normalized = key.trim();
    if (!normalized) return;
    const map = multilineToMap(source, allowedValues);
    if (!(normalized in map)) return;
    delete map[normalized];
    setter(mapToMultiline(map));
  }

  function addImageToGallery(url: string) {
    const normalized = url.trim();
    if (!normalized) return;
    setImageGallery((prev) => (prev.some((item) => item.url === normalized) ? prev : [...prev, { url: normalized }]));
    setImageUploadUrl("");
  }

  function removeGalleryImage(index: number) {
    setImageGallery((prev) => prev.filter((_, i) => i !== index));
  }

  function updateGalleryImageAlt(index: number, alt: string) {
    setImageGallery((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;
        const nextAlt = alt.trim();
        return nextAlt ? { ...item, alt: nextAlt } : { ...item, alt: undefined };
      }),
    );
  }

  function setPrimaryImage(index: number) {
    setImageGallery((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      const next = [...prev];
      const [selected] = next.splice(index, 1);
      next.unshift(selected);
      return next;
    });
  }

  function reorderGalleryImages(fromIndex: number, toIndex: number) {
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
    setImageGallery((prev) => {
      if (fromIndex >= prev.length || toIndex >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  }

  async function uploadGalleryFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setImagesUploading(true);
    try {
      const uploadedImages: GalleryImageItem[] = [];
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        const response = await fetch("/api/uploads/image", {
          method: "POST",
          body: formData,
        });
        const body = (await response.json().catch(() => ({}))) as { url?: string; publicId?: string; error?: string };
        if (!response.ok || !body.url) {
          throw new Error(body.error ?? `Failed to upload ${file.name}`);
        }
        uploadedImages.push({
          url: body.url,
          ...(typeof body.publicId === "string" && body.publicId.trim() ? { publicId: body.publicId.trim() } : {}),
        });
      }
      setImageGallery((prev) => {
        const next = [...prev];
        for (const uploadedImage of uploadedImages) {
          if (next.some((entry) => entry.url === uploadedImage.url)) continue;
          next.push(uploadedImage);
        }
        return next;
      });
      setSuccess(`Uploaded ${uploadedImages.length} image${uploadedImages.length > 1 ? "s" : ""} to gallery.`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Failed to upload gallery images.");
    } finally {
      setImagesUploading(false);
    }
  }

  async function uploadCustomerImageFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setCustomerImagesUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of Array.from(files)) {
        const formData = new FormData();
        formData.append("file", file);
        const response = await fetch("/api/uploads/image", {
          method: "POST",
          body: formData,
        });
        const body = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!response.ok || !body.url) {
          throw new Error(body.error ?? `Failed to upload ${file.name}`);
        }
        uploadedUrls.push(body.url);
      }

      const existing = parseCustomerImagesText(customerImagesText);
      const seen = new Set(existing.map((entry) => entry.imageUrl));
      const nextLines = [...existing.map((entry) => `${entry.imageUrl}|${entry.customerName ?? ""}`)];
      for (const url of uploadedUrls) {
        if (seen.has(url)) continue;
        nextLines.push(`${url}|`);
        seen.add(url);
      }
      setCustomerImagesText(nextLines.join("\n"));
      setSuccess(`Uploaded ${uploadedUrls.length} customer image${uploadedUrls.length > 1 ? "s" : ""}.`);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Failed to upload customer images.");
    } finally {
      setCustomerImagesUploading(false);
    }
  }

  function updateCustomerReviewRow(index: number, patch: Partial<CustomerReviewRow>) {
    setCustomerReviewRows((prev) => prev.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function removeCustomerReviewRow(index: number) {
    setCustomerReviewRows((prev) => prev.filter((_, rowIndex) => rowIndex !== index));
  }

  function validateBasics() {
    if (!categoryId) {
      setError("Please select a category.");
      return false;
    }
    if (!title.trim()) {
      setError("Title is required.");
      return false;
    }

    const effectiveSlug = slugify(slug || title);
    if (!effectiveSlug) {
      setError("Slug cannot be empty.");
      return false;
    }
    return true;
  }

  function buildPayload(forceDraft: boolean) {
    const effectiveSlug = slugify(slug || title);
    return {
      categoryId,
      title: title.trim(),
      slug: effectiveSlug,
      description: description.trim() || undefined,
      productType,
      customizationType,
      customizationConfig,
      basePrice: safeNumber(basePrice, 0),
      compareAtPrice: compareAtPrice.trim() ? safeNumber(compareAtPrice, 0) : null,
      status: forceDraft ? "DRAFT" : status,
      isFeatured,
      images: imageGallery.map((image, index) => ({
        url: image.url,
        alt: image.alt?.trim() || undefined,
        publicId: image.publicId?.trim() || undefined,
        sortOrder: index,
      })),
      variants: isCustomProduct
        ? []
        : generatedVariants.map((variant) => ({
            sku: variant.sku,
            title: variant.title,
            options: variant.options,
            price: variant.price,
            stock: variant.stock,
            isDefault: variant.isDefault,
            isActive: true,
          })),
    };
  }

  function submitProduct(forceDraft: boolean) {
    setError(null);
    setSuccess(null);
    if (!validateBasics()) return;

    startTransition(async () => {
      try {
        const payload = buildPayload(forceDraft);
        const editableId = mode === "edit" ? initialData?.id ?? serverDraftId : serverDraftId;
        const endpoint = editableId ? `/api/admin/products/${editableId}` : "/api/admin/products";
        const method = editableId ? "PATCH" : "POST";

        const res = await fetch(endpoint, {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const body = (await res.json().catch(() => ({}))) as { error?: string; item?: { id: string } };
        if (!res.ok) {
          throw new Error(body.error || `Failed to ${forceDraft ? "save draft" : mode} product.`);
        }

        if (body.item?.id) {
          setServerDraftId(body.item.id);
        }

        setSuccess(
          forceDraft
            ? "Draft saved to database."
            : mode === "edit"
              ? "Product updated successfully."
              : "Product created successfully.",
        );
        window.localStorage.removeItem(draftKey);
        setLastSavedAt(null);
        router.refresh();
        if (!forceDraft && mode === "create") {
          setTimeout(() => {
            router.push("/admin/products");
          }, 700);
        }
      } catch (submitError) {
        setError(
          submitError instanceof Error
            ? submitError.message
            : `Failed to ${forceDraft ? "save draft" : mode} product.`,
        );
      }
    });
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    submitProduct(false);
  }

  function resetDraft() {
    window.localStorage.removeItem(draftKey);
    setLastSavedAt(null);
    setServerDraftId(mode === "edit" ? initialData?.id ?? null : null);
    setSuccess("Draft cleared for this product.");
  }

  function duplicateProduct() {
    if (mode !== "edit" || !initialData) return;
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      try {
        const res = await fetch(`/api/admin/products/${initialData.id}/duplicate`, { method: "POST" });
        const body = (await res.json().catch(() => ({}))) as { error?: string; item?: { id: string } };
        if (!res.ok || !body.item?.id) {
          throw new Error(body.error ?? "Failed to duplicate product.");
        }
        setSuccess("Product duplicated. Opening copy...");
        window.localStorage.removeItem(draftKey);
        router.push(`/admin/products/${body.item.id}/edit`);
      } catch (dupError) {
        setError(dupError instanceof Error ? dupError.message : "Failed to duplicate product.");
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <section className="grid gap-4 rounded-xl border border-zinc-200 p-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Product Title</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (!slugTouched) setSlug(slugify(e.target.value));
            }}
            placeholder="Business Logo Custom Neon"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Slug</span>
          <input
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(slugify(e.target.value));
            }}
            placeholder="business-logo-custom-neon"
          />
        </label>

        <label className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">Description</span>
          <textarea className="w-full rounded-md border border-zinc-300 px-3 py-2" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Category</span>
          <select className="w-full rounded-md border border-zinc-300 px-3 py-2" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Product Type</span>
          <select className="w-full rounded-md border border-zinc-300 px-3 py-2" value={productType} onChange={(e) => setProductType(e.target.value as ProductType)}>
            <option value="CANVAS">CANVAS</option>
            <option value="NEON">NEON</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Customization Type</span>
          <select className="w-full rounded-md border border-zinc-300 px-3 py-2" value={customizationType} onChange={(e) => setCustomizationType(e.target.value as CustomizationType)}>
            <option value="NONE">NONE</option>
            <option value="CANVAS">CANVAS</option>
            <option value="NEON">NEON</option>
          </select>
        </label>

        <div className="block sm:col-span-2 rounded-md border border-zinc-200 bg-zinc-50 p-3">
          <p className="text-xs uppercase tracking-wide text-zinc-500">Preview Mode</p>
          <p className="mt-1 text-sm font-semibold text-zinc-900">{neonPreviewMode}</p>
          <p className="mt-1 text-xs text-zinc-600">{neonPreviewHint}</p>
        </div>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Status</span>
          <select className="w-full rounded-md border border-zinc-300 px-3 py-2" value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)}>
            <option value="DRAFT">DRAFT</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="ARCHIVED">ARCHIVED</option>
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Base Price</span>
          <input type="number" min={0} step="0.01" className="w-full rounded-md border border-zinc-300 px-3 py-2" value={basePrice} onChange={(e) => setBasePrice(e.target.value)} />
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Compare At Price (optional)</span>
          <input type="number" min={0} step="0.01" className="w-full rounded-md border border-zinc-300 px-3 py-2" value={compareAtPrice} onChange={(e) => setCompareAtPrice(e.target.value)} />
        </label>

        <div className="block sm:col-span-2">
          <span className="mb-1 block text-sm font-medium">Product Gallery</span>
          <div className="space-y-2 rounded-md border border-zinc-200 p-3">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-zinc-600">Upload from your computer</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="w-full rounded-md border border-zinc-300 px-3 py-2 text-sm"
                onChange={(e) => void uploadGalleryFiles(e.target.files)}
              />
            </label>
            <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
              <input
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={imageUploadUrl}
                onChange={(e) => setImageUploadUrl(e.target.value)}
                placeholder="Or paste image URL and add to gallery"
              />
              <button
                type="button"
                onClick={() => addImageToGallery(imageUploadUrl)}
                className="rounded-md border border-zinc-300 px-4 py-2 text-sm"
              >
                Add URL
              </button>
            </div>
            <p className="text-xs text-zinc-500">
              First image is used as primary product image. Click &quot;Set Primary&quot; on any thumbnail to move it first.
            </p>
            <p className="text-xs text-zinc-500">Tip: drag and drop thumbnails to reorder gallery images.</p>
            {productType === "NEON" && customizationType === "NONE" && (
              <p className="text-xs text-zinc-500">
                Color image mapping tip: in image alt/public ID use <code>color:Hot Pink</code>,{" "}
                <code>color:Sunset Orange</code>, etc.
              </p>
            )}
            {imagesUploading && <p className="text-xs text-zinc-600">Uploading images...</p>}
            {imageGallery.length > 0 ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {imageGallery.map((image, index) => (
                  <div
                    key={`${image.url}-${index}`}
                    draggable
                    onDragStart={() => {
                      setDraggedImageIndex(index);
                      setDragOverImageIndex(index);
                    }}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragOverImageIndex(index);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      if (draggedImageIndex == null) return;
                      reorderGalleryImages(draggedImageIndex, index);
                      setDraggedImageIndex(null);
                      setDragOverImageIndex(null);
                    }}
                    onDragEnd={() => {
                      setDraggedImageIndex(null);
                      setDragOverImageIndex(null);
                    }}
                    className={`overflow-hidden rounded-md border bg-zinc-50 ${
                      dragOverImageIndex === index ? "border-sky-400 ring-2 ring-sky-100" : "border-zinc-200"
                    }`}
                  >
                    <div className="aspect-[4/3] bg-zinc-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image.url} alt={image.alt || `Gallery ${index + 1}`} className="h-full w-full object-cover" />
                    </div>
                    <div className="px-2 pt-2">
                      <input
                        className="w-full rounded border border-zinc-300 px-2 py-1 text-[11px]"
                        value={image.alt ?? ""}
                        onChange={(event) => updateGalleryImageAlt(index, event.target.value)}
                        placeholder="Alt / color tag e.g. [color:Hot Pink]"
                      />
                    </div>
                    <div className="flex gap-1 p-2">
                      <button
                        type="button"
                        onClick={() => setPrimaryImage(index)}
                        className="flex-1 rounded border border-zinc-300 px-2 py-1 text-[11px]"
                      >
                        {index === 0 ? "Primary" : "Set Primary"}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeGalleryImage(index)}
                        className="rounded border border-red-300 px-2 py-1 text-[11px] text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500">No gallery images added yet.</p>
            )}
          </div>
        </div>

        {!isCustomProduct && (
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Default Stock Per Variant</span>
            <input type="number" min={0} className="w-full rounded-md border border-zinc-300 px-3 py-2" value={stockDefault} onChange={(e) => setStockDefault(e.target.value)} />
          </label>
        )}

        <label className="inline-flex items-center gap-2 sm:col-span-2">
          <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
          <span className="text-sm font-medium">Featured product</span>
        </label>
      </section>

      {!isCustomProduct && (
      <section className="space-y-4 rounded-xl border border-zinc-200 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Variant Attributes & Pricing</h2>
            <p className="text-sm text-zinc-600">Define attributes and per-value price deltas to auto-generate variants.</p>
          </div>
          <button type="button" onClick={addAttributeGroup} className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
            Add Attribute
          </button>
        </div>

        {attributes.map((group, groupIndex) => (
          <div key={`group-${groupIndex}`} className="space-y-3 rounded-lg border border-zinc-200 p-3">
            <div className="flex items-center gap-2">
              <input className="w-full rounded-md border border-zinc-300 px-3 py-2" value={group.name} onChange={(e) => updateAttributeName(groupIndex, e.target.value)} placeholder="Attribute name (e.g. size, frame, material)" />
              <button type="button" onClick={() => removeAttributeGroup(groupIndex)} className="rounded-md border border-red-300 px-3 py-2 text-sm text-red-600">
                Remove
              </button>
            </div>

            <div className="space-y-2">
              {group.values.map((value, valueIndex) => (
                <div key={`value-${groupIndex}-${valueIndex}`} className="grid gap-2 sm:grid-cols-[1fr_160px_auto]">
                  <input className="rounded-md border border-zinc-300 px-3 py-2" value={value.value} onChange={(e) => updateAttributeValue(groupIndex, valueIndex, { value: e.target.value })} placeholder="Option value (e.g. 24 inch, black frame)" />
                  <input
                    type="number"
                    step="0.01"
                    className="rounded-md border border-zinc-300 px-3 py-2"
                    value={value.priceDelta}
                    onChange={(e) => updateAttributeValue(groupIndex, valueIndex, { priceDelta: safeNumber(e.target.value, 0) })}
                    placeholder="Price delta"
                  />
                  <button type="button" onClick={() => removeAttributeValue(groupIndex, valueIndex)} className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
                    Delete
                  </button>
                </div>
              ))}
              <button type="button" onClick={() => addAttributeValue(groupIndex)} className="rounded-md border border-zinc-300 px-3 py-2 text-sm">
                Add Value
              </button>
            </div>
          </div>
        ))}
      </section>
      )}

      <section className="space-y-3 rounded-xl border border-zinc-200 p-4">
        <h2 className="text-lg font-semibold">Customization Config</h2>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={enableUpload} onChange={(e) => setEnableUpload(e.target.checked)} />
          <span className="text-sm">Allow file upload</span>
        </label>

        {(customizationType === "CANVAS" || customizationType === "NEON") && (
          <>
            <div className="space-y-3 rounded-md border border-zinc-200 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Size Rows</p>
                <button
                  type="button"
                  className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                  onClick={() => setSizeList((prev) => addCsvItem(prev, `Size ${sizeItems.length + 1}`))}
                >
                  Add Size
                </button>
              </div>
              {sizeItems.map((size, index) => (
                <div key={`size-row-${index}`} className="grid gap-2 rounded-md border border-zinc-200 p-2 sm:grid-cols-[1fr_1.4fr_120px_auto]">
                  <input
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={size}
                    onChange={(e) => {
                      const next = e.target.value;
                      setSizeList((prev) => updateCsvItem(prev, index, next));
                      renamePriceMapKey(setSizePriceMap, size, next);
                      renameTextMapKey(setSizeDescriptionText, sizeDescriptionText, size, next, sizeItems);
                    }}
                    placeholder="Size value"
                  />
                  <input
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={sizeDescriptionMap[size] ?? ""}
                    onChange={(e) =>
                      setTextMapEntry(setSizeDescriptionText, sizeDescriptionText, size, e.target.value, sizeItems)
                    }
                    placeholder="Description shown below size"
                  />
                  <input
                    type="number"
                    step="0.01"
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={sizePriceMap[size] ?? 0}
                    onChange={(e) => updatePriceMapValue(setSizePriceMap, size, e.target.value)}
                    placeholder="Delta"
                  />
                  <button
                    type="button"
                    className="rounded-md border border-red-300 px-2 py-2 text-xs text-red-600"
                    onClick={() => {
                      setSizeList((prev) => removeCsvItem(prev, index));
                      removePriceMapKey(setSizePriceMap, size);
                      removeTextMapKey(setSizeDescriptionText, sizeDescriptionText, size, sizeItems);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-3 rounded-md border border-zinc-200 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Shape Rows</p>
                <button
                  type="button"
                  className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                  onClick={() => setShapeList((prev) => addCsvItem(prev, `Shape ${shapeItems.length + 1}`))}
                >
                  Add Shape
                </button>
              </div>
              {shapeItems.map((shape, index) => (
                <div key={`shape-row-${index}`} className="grid gap-2 rounded-md border border-zinc-200 p-2 sm:grid-cols-[1fr_1.4fr_120px_auto]">
                  <input
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={shape}
                    onChange={(e) => {
                      const next = e.target.value;
                      setShapeList((prev) => updateCsvItem(prev, index, next));
                      renamePriceMapKey(setShapePriceMap, shape, next);
                      renameTextMapKey(setShapeDescriptionText, shapeDescriptionText, shape, next, shapeItems);
                    }}
                    placeholder="Shape value"
                  />
                  <input
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={shapeDescriptionMap[shape] ?? ""}
                    onChange={(e) =>
                      setTextMapEntry(setShapeDescriptionText, shapeDescriptionText, shape, e.target.value, shapeItems)
                    }
                    placeholder="Description shown below shape"
                  />
                  <input
                    type="number"
                    step="0.01"
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={shapePriceMap[shape] ?? 0}
                    onChange={(e) => updatePriceMapValue(setShapePriceMap, shape, e.target.value)}
                    placeholder="Delta"
                  />
                  <button
                    type="button"
                    className="rounded-md border border-red-300 px-2 py-2 text-xs text-red-600"
                    onClick={() => {
                      setShapeList((prev) => removeCsvItem(prev, index));
                      removePriceMapKey(setShapePriceMap, shape);
                      removeTextMapKey(setShapeDescriptionText, shapeDescriptionText, shape, shapeItems);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {customizationType === "CANVAS" && (
          <div className="space-y-3 rounded-md border border-zinc-200 p-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold">Frame Rows</p>
              <button
                type="button"
                className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                onClick={() => setFrameList((prev) => addCsvItem(prev, `Frame ${frameItems.length + 1}`))}
              >
                Add Frame
              </button>
            </div>
            {frameItems.map((frame, index) => (
              <div key={`frame-row-${index}`} className="grid gap-2 rounded-md border border-zinc-200 p-2 sm:grid-cols-[1fr_1.5fr_120px_auto]">
                <input
                  className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                  value={frame}
                  onChange={(e) => {
                    const next = e.target.value;
                    setFrameList((prev) => updateCsvItem(prev, index, next));
                    renamePriceMapKey(setFramePriceMap, frame, next);
                    renameTextMapKey(setFrameDescriptionText, frameDescriptionText, frame, next, frameItems);
                  }}
                  placeholder="Frame value"
                />
                <input
                  className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                  value={frameDescriptionMap[frame] ?? ""}
                  onChange={(e) =>
                    setTextMapEntry(setFrameDescriptionText, frameDescriptionText, frame, e.target.value, frameItems)
                  }
                  placeholder="Description"
                />
                <input
                  type="number"
                  step="0.01"
                  className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                  value={framePriceMap[frame] ?? 0}
                  onChange={(e) => updatePriceMapValue(setFramePriceMap, frame, e.target.value)}
                  placeholder="Delta"
                />
                <button
                  type="button"
                  className="rounded-md border border-red-300 px-2 py-2 text-xs text-red-600"
                  onClick={() => {
                    setFrameList((prev) => removeCsvItem(prev, index));
                    removePriceMapKey(setFramePriceMap, frame);
                    removeTextMapKey(setFrameDescriptionText, frameDescriptionText, frame, frameItems);
                  }}
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}

        {customizationType === "NEON" && (
          <>
            <div className="space-y-3 rounded-md border border-zinc-200 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Font Rows</p>
                <button
                  type="button"
                  className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                  onClick={() => setFontList((prev) => addCsvItem(prev, `Font ${fontItems.length + 1}`))}
                >
                  Add Font
                </button>
              </div>
              {fontItems.map((font, index) => (
                <div key={`font-row-${index}`} className="grid gap-2 rounded-md border border-zinc-200 p-2 sm:grid-cols-[1fr_1.5fr_120px_auto]">
                  <input
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={font}
                    onChange={(e) => {
                      const next = e.target.value;
                      setFontList((prev) => updateCsvItem(prev, index, next));
                      renamePriceMapKey(setFontPriceMap, font, next);
                      renameTextMapKey(setFontStyleText, fontStyleText, font, next, fontItems);
                    }}
                    placeholder="Font name"
                  />
                  <input
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={fontStyleMap[font] ?? ""}
                    onChange={(e) => setTextMapEntry(setFontStyleText, fontStyleText, font, e.target.value, fontItems)}
                    placeholder='CSS font-family value'
                  />
                  <input
                    type="number"
                    step="0.01"
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={fontPriceMap[font] ?? 0}
                    onChange={(e) => updatePriceMapValue(setFontPriceMap, font, e.target.value)}
                    placeholder="Delta"
                  />
                  <button
                    type="button"
                    className="rounded-md border border-red-300 px-2 py-2 text-xs text-red-600"
                    onClick={() => {
                      setFontList((prev) => removeCsvItem(prev, index));
                      removePriceMapKey(setFontPriceMap, font);
                      removeTextMapKey(setFontStyleText, fontStyleText, font, fontItems);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-3 rounded-md border border-zinc-200 p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">Color Rows</p>
                <button
                  type="button"
                  className="rounded-md border border-zinc-300 px-2 py-1 text-xs"
                  onClick={() => setColorList((prev) => addCsvItem(prev, `Color ${colorItems.length + 1}`))}
                >
                  Add Color
                </button>
              </div>
              {colorItems.map((color, index) => (
                <div key={`color-row-${index}`} className="grid gap-2 rounded-md border border-zinc-200 p-2 sm:grid-cols-[1fr_130px_120px_auto]">
                  <input
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={color}
                    onChange={(e) => {
                      const next = e.target.value;
                      setColorList((prev) => updateCsvItem(prev, index, next));
                      renamePriceMapKey(setColorPriceMap, color, next);
                      renameTextMapKey(setColorHexText, colorHexText, color, next, colorItems);
                    }}
                    placeholder="Color name"
                  />
                  <input
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={colorHexMap[color] ?? ""}
                    onChange={(e) => setTextMapEntry(setColorHexText, colorHexText, color, e.target.value, colorItems)}
                    placeholder="#ff4dbe"
                  />
                  <input
                    type="number"
                    step="0.01"
                    className="rounded-md border border-zinc-300 px-2 py-2 text-sm"
                    value={colorPriceMap[color] ?? 0}
                    onChange={(e) => updatePriceMapValue(setColorPriceMap, color, e.target.value)}
                    placeholder="Delta"
                  />
                  <button
                    type="button"
                    className="rounded-md border border-red-300 px-2 py-2 text-xs text-red-600"
                    onClick={() => {
                      setColorList((prev) => removeCsvItem(prev, index));
                      removePriceMapKey(setColorPriceMap, color);
                      removeTextMapKey(setColorHexText, colorHexText, color, colorItems);
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-3 rounded-md border border-zinc-200 p-3">
              <h3 className="text-sm font-semibold">Neon Size Constraints</h3>
              <p className="text-xs text-zinc-600">
                Enter one row per size in <code>Size|MaxLines|MaxCharsPerLine</code> format (e.g. <code>18|2|8</code>).
              </p>
              <textarea
                rows={5}
                className="w-full rounded-md border border-zinc-300 px-2 py-2 text-xs"
                value={neonSizeConstraintsText}
                onChange={(e) => setNeonSizeConstraintsText(e.target.value)}
                placeholder={"12|1|8\n18|2|8\n24|3|11\n30|3|15\n36|3|17"}
              />
            </div>
          </>
        )}

        <div className="space-y-3 rounded-md border border-zinc-200 p-3">
          <h3 className="text-sm font-semibold">Storefront Content Blocks</h3>
          <p className="text-xs text-zinc-600">
            These rows appear below the main product details. Use one item per line.
          </p>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600">Additional Details (`Label|Value`)</span>
            <textarea
              rows={4}
              className="w-full rounded-md border border-zinc-300 px-2 py-2 text-xs"
              value={additionalDetailsText}
              onChange={(e) => setAdditionalDetailsText(e.target.value)}
              placeholder={"Material|Premium acrylic\nWarranty|1 year\nShipping|Free in Canada"}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600">Reviews (`Name|Rating 1-5|Comment`)</span>
            <textarea
              rows={4}
              className="w-full rounded-md border border-zinc-300 px-2 py-2 text-xs"
              value={productReviewsText}
              onChange={(e) => setProductReviewsText(e.target.value)}
              placeholder={"Ava|5|Amazing glow and premium quality.\nLeo|4|Fast shipping and easy install."}
            />
          </label>

          <div className="space-y-2 rounded-md border border-zinc-200 p-2">
            <p className="text-xs font-semibold text-zinc-600">
              Customer Review Moderation (submissions from product page)
            </p>
            {customerReviewRows.length === 0 ? (
              <p className="text-xs text-zinc-500">No customer submissions yet.</p>
            ) : (
              <div className="space-y-2">
                {customerReviewRows.map((row, index) => (
                  <div key={row.id} className="space-y-2 rounded-md border border-zinc-200 p-2">
                    <div className="grid gap-2 sm:grid-cols-[1fr_90px_110px_auto]">
                      <input
                        className="rounded-md border border-zinc-300 px-2 py-2 text-xs"
                        value={row.name}
                        onChange={(e) => updateCustomerReviewRow(index, { name: e.target.value })}
                        placeholder="Customer name"
                      />
                      <input
                        type="number"
                        min={1}
                        max={5}
                        className="rounded-md border border-zinc-300 px-2 py-2 text-xs"
                        value={row.rating}
                        onChange={(e) => updateCustomerReviewRow(index, { rating: Math.min(5, Math.max(1, Math.trunc(Number(e.target.value) || 5))) })}
                      />
                      <label className="inline-flex items-center gap-2 rounded-md border border-zinc-300 px-2 py-2 text-xs">
                        <input
                          type="checkbox"
                          checked={row.isVisible}
                          onChange={(e) => updateCustomerReviewRow(index, { isVisible: e.target.checked })}
                        />
                        Show on site
                      </label>
                      <button
                        type="button"
                        className="rounded-md border border-red-300 px-2 py-2 text-xs text-red-600"
                        onClick={() => removeCustomerReviewRow(index)}
                      >
                        Remove
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      className="w-full rounded-md border border-zinc-300 px-2 py-2 text-xs"
                      value={row.comment}
                      onChange={(e) => updateCustomerReviewRow(index, { comment: e.target.value })}
                      placeholder="Review comment"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600">Product FAQs (`Question|Answer`)</span>
            <textarea
              rows={4}
              className="w-full rounded-md border border-zinc-300 px-2 py-2 text-xs"
              value={productFaqsText}
              onChange={(e) => setProductFaqsText(e.target.value)}
              placeholder={"Is remote included?|Yes, with dimmer support.\nCan I use it outdoors?|Only in covered areas."}
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-medium text-zinc-600">Customer Images (`Image URL|Customer Name optional`)</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="mb-2 w-full rounded-md border border-zinc-300 px-2 py-2 text-xs"
              onChange={(e) => void uploadCustomerImageFiles(e.target.files)}
            />
            {customerImagesUploading && <p className="mb-2 text-xs text-zinc-600">Uploading customer images...</p>}
            <textarea
              rows={4}
              className="w-full rounded-md border border-zinc-300 px-2 py-2 text-xs"
              value={customerImagesText}
              onChange={(e) => setCustomerImagesText(e.target.value)}
              placeholder={"https://.../real-setup-1.jpg|Emma\nhttps://.../real-setup-2.jpg|"}
            />
          </label>
        </div>

        <pre className="overflow-x-auto rounded-md border border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-700">{JSON.stringify(customizationConfig, null, 2)}</pre>
      </section>

      {!isCustomProduct && (
      <section className="rounded-xl border border-zinc-200 p-4">
        <h2 className="text-lg font-semibold">Generated Variants ({generatedVariants.length})</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-zinc-50 text-zinc-600">
              <tr>
                <th className="px-3 py-2">SKU</th>
                <th className="px-3 py-2">Title</th>
                <th className="px-3 py-2">Price</th>
                <th className="px-3 py-2">Stock</th>
              </tr>
            </thead>
            <tbody>
              {generatedVariants.map((variant) => (
                <tr key={variant.sku} className="border-t border-zinc-100">
                  <td className="px-3 py-2">{variant.sku}</td>
                  <td className="px-3 py-2">{variant.title}</td>
                  <td className="px-3 py-2">CA${variant.price.toFixed(2)}</td>
                  <td className="px-3 py-2">{variant.stock}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {success && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{success}</p>}
      <div className="flex items-center justify-between rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
        <p>Draft autosave: {lastSavedAt ? new Date(lastSavedAt).toLocaleString("en-CA") : "Not saved yet"}</p>
        <button type="button" onClick={resetDraft} className="rounded border border-zinc-300 px-2 py-1 text-xs">
          Clear Draft
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {mode === "edit" && initialData && (
          <button
            type="button"
            disabled={pending}
            onClick={duplicateProduct}
            className="rounded-md border border-zinc-300 px-4 py-3 text-sm font-semibold text-zinc-900 disabled:opacity-60"
          >
            Duplicate Product
          </button>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={() => submitProduct(true)}
          className="rounded-md border border-zinc-300 px-4 py-3 text-sm font-semibold text-zinc-900 disabled:opacity-60"
        >
          Save Draft to DB
        </button>
        <button type="submit" disabled={pending} className="flex-1 rounded-md bg-black px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? (mode === "edit" ? "Saving Product..." : "Creating Product...") : mode === "edit" ? "Save Product" : "Create Product"}
        </button>
      </div>
    </form>
  );
}
