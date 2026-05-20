export type CustomizationType = "NONE" | "CANVAS" | "NEON";

type PriceMap = Record<string, number>;

type PriceAdjustments = {
  sizes: PriceMap;
  fonts: PriceMap;
  colors: PriceMap;
  shapes: PriceMap;
  frames: PriceMap;
};

type NeonSizeConstraint = {
  maxLines: number;
  maxCharsPerLine: number;
};

type DescriptionMaps = {
  sizes: Record<string, string>;
  shapes: Record<string, string>;
  frames: Record<string, string>;
};

type StyleMaps = {
  fonts: Record<string, string>;
  colors: Record<string, string>;
};

export type NormalizedCustomizationConfig = {
  allowUpload: boolean;
  sizes: string[];
  fonts: string[];
  colors: string[];
  shapes: string[];
  frames: string[];
  priceAdjustments: PriceAdjustments;
  descriptions: DescriptionMaps;
  styleMaps: StyleMaps;
  neonSizeConstraints: Record<string, NeonSizeConstraint>;
};

const DEFAULT_NEON_SHAPES = ["Rectangle", "Cut to shape", "Circle", "Ornate Shape", "Rounded Rectangle"] as const;

const NEON_SHAPE_ALIASES: Record<string, string> = {
  Ornate: "Ornate Shape",
  "Ornate shape": "Ornate Shape",
  "Rounded Rectengle": "Rounded Rectangle",
};

function normalizeNeonShape(shape: string): string {
  const trimmed = shape.trim();
  return NEON_SHAPE_ALIASES[trimmed] ?? trimmed;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

function asStringList(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  return value.map((entry) => String(entry).trim()).filter(Boolean);
}

function asPriceMap(value: unknown): PriceMap {
  const map: PriceMap = {};
  const obj = asRecord(value);
  for (const [key, raw] of Object.entries(obj)) {
    const normalizedKey = key.trim();
    if (!normalizedKey) continue;
    const parsed = typeof raw === "number" ? raw : Number(raw);
    map[normalizedKey] = Number.isFinite(parsed) ? parsed : 0;
  }
  return map;
}

function asTextMap(value: unknown): Record<string, string> {
  const map: Record<string, string> = {};
  const obj = asRecord(value);
  for (const [key, raw] of Object.entries(obj)) {
    const normalizedKey = key.trim();
    const normalizedValue = String(raw ?? "").trim();
    if (!normalizedKey || !normalizedValue) continue;
    map[normalizedKey] = normalizedValue;
  }
  return map;
}

const DEFAULT_NEON_SIZE_CONSTRAINTS: Record<string, NeonSizeConstraint> = {
  "12": { maxLines: 1, maxCharsPerLine: 8 },
  "18": { maxLines: 2, maxCharsPerLine: 8 },
  "24": { maxLines: 3, maxCharsPerLine: 11 },
  "30": { maxLines: 3, maxCharsPerLine: 15 },
  "36": { maxLines: 3, maxCharsPerLine: 17 },
};

function normalizeSizeKey(value: string): string {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/inches?/g, "in")
    .replace(/\"|\'/g, "");
}

function normalizeNeonSizeKey(value: string): string {
  const normalized = normalizeSizeKey(value);
  const strippedDigits = normalized.replace(/in$/, "").replace(/\D+/g, "");
  return strippedDigits || normalized;
}

function readNeonSizeConstraints(config: Record<string, unknown>): Record<string, NeonSizeConstraint> {
  const raw = asRecord(config.neonSizeConstraints);
  const result: Record<string, NeonSizeConstraint> = {};
  for (const [key, value] of Object.entries(raw)) {
    const normalizedKey = normalizeNeonSizeKey(String(key));
    if (!normalizedKey) continue;
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const row = value as Record<string, unknown>;
    const maxLines = Number(row.maxLines);
    const maxCharsPerLine = Number(row.maxCharsPerLine);
    if (!Number.isFinite(maxLines) || maxLines < 1 || !Number.isFinite(maxCharsPerLine) || maxCharsPerLine < 1) continue;
    result[normalizedKey] = { maxLines: Math.trunc(maxLines), maxCharsPerLine: Math.trunc(maxCharsPerLine) };
  }
  return result;
}

export function getNeonConstraints(size: string, fallback: Record<string, NeonSizeConstraint> = DEFAULT_NEON_SIZE_CONSTRAINTS): NeonSizeConstraint {
  const raw = String(size).trim();
  const key = normalizeNeonSizeKey(raw);
  if (key && fallback[key]) {
    return fallback[key];
  }

  if (fallback[raw]) {
    return fallback[raw];
  }

  const matched = Object.entries(fallback).find(([k]) => normalizeSizeKey(k) === normalizeSizeKey(raw));
  if (matched) {
    return matched[1];
  }

  return { maxLines: 3, maxCharsPerLine: 15 };
}

function readPriceAdjustments(config: Record<string, unknown>): PriceAdjustments {
  const root = asRecord(config.priceAdjustments);
  return {
    sizes: asPriceMap(root.sizes),
    fonts: asPriceMap(root.fonts),
    colors: asPriceMap(root.colors),
    shapes: asPriceMap(root.shapes),
    frames: asPriceMap(root.frames),
  };
}

function readDescriptions(config: Record<string, unknown>): DescriptionMaps {
  return {
    sizes: asTextMap(config.sizeDescriptions),
    shapes: asTextMap(config.shapeDescriptions),
    frames: asTextMap(config.frameDescriptions),
  };
}

function readStyleMaps(config: Record<string, unknown>): StyleMaps {
  return {
    fonts: asTextMap(config.fontStyles),
    colors: asTextMap(config.colorHexes),
  };
}

export function normalizeCustomizationConfig(
  customizationType: CustomizationType,
  customizationConfig: unknown,
): NormalizedCustomizationConfig {
  const config = asRecord(customizationConfig);
  const allowUpload = typeof config.allowUpload === "boolean" ? config.allowUpload : true;
  const sizes = asStringList(config.sizes, customizationType === "CANVAS" ? ["8 x 12 inches"] : ["18"]);
  const rawShapes = asStringList(
    config.shapes,
    customizationType === "CANVAS" ? ["Popular Sizes"] : ["Rectangle"],
  );
  const shapes =
    customizationType === "NEON"
      ? Array.from(new Set([...rawShapes.map(normalizeNeonShape), ...DEFAULT_NEON_SHAPES]))
      : rawShapes;

  const defaults =
    customizationType === "NEON"
      ? {
          fonts: ["Signature"],
          colors: ["Hot Pink"],
          frames: [] as string[],
        }
      : {
          fonts: [] as string[],
          colors: [] as string[],
          frames: ["Without Frame (Rolled)"],
        };

  return {
    allowUpload,
    sizes,
    shapes,
    fonts: asStringList(config.fonts, defaults.fonts),
    colors: asStringList(config.colors, defaults.colors),
    frames: asStringList(config.frames, defaults.frames),
    priceAdjustments: readPriceAdjustments(config),
    descriptions: readDescriptions(config),
    styleMaps: readStyleMaps(config),
    neonSizeConstraints:
      customizationType === "NEON" ? readNeonSizeConstraints(config) : DEFAULT_NEON_SIZE_CONSTRAINTS,
  };
}

function resolveDelta(map: PriceMap, key: unknown): number {
  const normalizedKey = String(key ?? "").trim();
  if (!normalizedKey) return 0;
  return map[normalizedKey] ?? 0;
}

function toSafePrice(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Number(value.toFixed(2));
}

export function calculateCustomizationUnitPrice(input: {
  basePrice: number;
  customizationType: CustomizationType;
  customizationConfig: unknown;
  customizationPayload?: Record<string, unknown> | null;
}) {
  const { basePrice, customizationType, customizationPayload } = input;
  const payload = asRecord(customizationPayload);
  if (customizationType === "NONE") return toSafePrice(basePrice);

  const config = normalizeCustomizationConfig(customizationType, input.customizationConfig);
  const adjustments = config.priceAdjustments;

  let total = basePrice;
  if (customizationType === "CANVAS") {
    total += resolveDelta(adjustments.sizes, payload.size);
    total += resolveDelta(adjustments.shapes, payload.shape);
    total += resolveDelta(adjustments.frames, payload.frameOption);
  } else if (customizationType === "NEON") {
    total += resolveDelta(adjustments.sizes, payload.sizeInch);
    total += resolveDelta(adjustments.fonts, payload.font);
    total += resolveDelta(adjustments.colors, payload.color);
    total += resolveDelta(adjustments.shapes, normalizeNeonShape(String(payload.backboardShape ?? "")));
  }

  return toSafePrice(total);
}
