"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { calculateCustomizationUnitPrice, normalizeCustomizationConfig, getNeonConstraints as getNeonConstraintsFromConfig } from "@/src/lib/customization/pricing";
import { formatMoney } from "@/src/lib/utils/money";

type VariantOption = {
  id: string;
  title: string;
  price: number;
};

type SimpleCanvasVariant = {
  variantId: string;
  size: string;
  frame: string;
};

type SimpleNeonVariant = {
  variantId: string;
  size: string;
  backing: string;
};

type Props = {
  productId: string;
  productTitle: string;
  productType?: "CANVAS" | "NEON";
  customizationType: "NONE" | "CANVAS" | "NEON";
  basePrice: number;
  customizationConfig: Record<string, unknown>;
  variants: VariantOption[];
  simpleNeonColorChoices?: string[];
};

type NeonFontOption = {
  value: string;
  preview: string;
  family: string;
};

type NeonColorOption = {
  value: string;
  hex: string;
  glow: string;
};

type NeonShapeOption = {
  value: string;
  description: string;
};

const MAX_PRODUCT_UPLOAD_FILES = 10;
const MAX_PRODUCT_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PRODUCT_UPLOAD_MIME = new Set([
  "image/png",
  "image/jpeg",
  "application/pdf",
]);

function getFileExtension(name: string) {
  const parts = name.toLowerCase().split(".");
  return parts.length > 1 ? parts.pop() ?? "" : "";
}

function isAllowedProductUploadFile(file: File) {
  const extension = getFileExtension(file.name);
  return (
    ALLOWED_PRODUCT_UPLOAD_MIME.has(file.type) ||
    extension === "png" ||
    extension === "jpg" ||
    extension === "jpeg" ||
    extension === "pdf"
  );
}

function colorToGlow(hex: string) {
  const normalized = hex.replace("#", "").trim();
  if (!(normalized.length === 3 || normalized.length === 6)) return "rgba(255, 246, 219, 0.9)";
  const expanded =
    normalized.length === 3
      ? normalized
          .split("")
          .map((char) => `${char}${char}`)
          .join("")
      : normalized;
  const r = Number.parseInt(expanded.slice(0, 2), 16);
  const g = Number.parseInt(expanded.slice(2, 4), 16);
  const b = Number.parseInt(expanded.slice(4, 6), 16);
  if (![r, g, b].every(Number.isFinite)) return "rgba(255, 246, 219, 0.9)";
  return `rgba(${r}, ${g}, ${b}, 0.85)`;
}

function normalizeFontFamilyCssValue(value: string) {
  let normalized = value.trim();
  if (!normalized) return normalized;

  const doubleQuoteCount = (normalized.match(/"/g) ?? []).length;
  if (doubleQuoteCount % 2 === 1 && normalized.endsWith('"')) {
    normalized = normalized.slice(0, -1).trim();
  }

  const singleQuoteCount = (normalized.match(/'/g) ?? []).length;
  if (singleQuoteCount % 2 === 1 && normalized.endsWith("'")) {
    normalized = normalized.slice(0, -1).trim();
  }

  return normalized;
}

const neonFontFamilyMap: Record<string, string> = {
  Signature: '"Brush Script MT", "Segoe Script", cursive',
  Amanda: '"Lucida Handwriting", "Brush Script MT", cursive',
  ClassicType: '"Trebuchet MS", "Segoe UI", sans-serif',
  NeoTokyo: '"Arial Black", "Segoe UI", sans-serif',
  Vintage: 'Georgia, "Times New Roman", serif',
  NeonLite: '"Gill Sans", "Trebuchet MS", sans-serif',
  Monsieur: 'var(--font-neon-monsieur), cursive',
  Cookie: 'var(--font-neon-cookie), cursive',
  "Mea Culpa": 'var(--font-neon-mea-culpa), cursive',
  Carattere: 'var(--font-neon-carattere), cursive',
  Pacifico: 'var(--font-neon-pacifico), cursive',
};

const neonColorMap: Record<string, { hex: string; glow: string }> = {
  "Hot Pink": { hex: "#ff4dbe", glow: "rgba(255, 77, 190, 0.85)" },
  "Electric Blue": { hex: "#4bb8ff", glow: "rgba(75, 184, 255, 0.85)" },
  "Lime Glow": { hex: "#b8ff4a", glow: "rgba(184, 255, 74, 0.85)" },
  "Warm White": { hex: "#fff6db", glow: "rgba(255, 246, 219, 0.9)" },
  "Sunset Orange": { hex: "#ff9955", glow: "rgba(255, 153, 85, 0.85)" },
};

function resolveColorDotHex(colorName: string) {
  const fromMap = neonColorMap[colorName]?.hex;
  if (fromMap) return fromMap;
  const value = colorName.trim();
  if (!value) return "#d4d4d8";
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) return value;
  if (/^(rgb|hsl)a?\(/i.test(value)) return value;
  return value.toLowerCase().replace(/\s+/g, "") || "#d4d4d8";
}

const neonSizeHelperMap: Record<string, string> = {
  "12": "Maximum 1 line (3-8 letters)",
  "18": "Maximum 2 lines (5-8 letters each)",
  "24": "Maximum 3 lines (5-11 letters per line)",
  "30": "Maximum 3 lines (12-15 letters per line)",
  "36": "Maximum 3 lines (10-17 letters per line)",
};

function getNeonConstraints(size: string, constraints: Record<string, { maxLines: number; maxCharsPerLine: number }>) {
  return getNeonConstraintsFromConfig(size, constraints);
}

function validateNeonText(value: string, size: string, constraints: Record<string, { maxLines: number; maxCharsPerLine: number }>) {
  const { maxLines, maxCharsPerLine } = getNeonConstraints(size, constraints);
  const lines = value.split(/\r?\n/).map((line) => line.trim());

  const errors: string[] = [];
  if (lines.length > maxLines) {
    errors.push(`Maximum ${maxLines} line${maxLines === 1 ? "" : "s"} allowed for selected size.`);
  }

  lines.forEach((line, index) => {
    if (line.length > maxCharsPerLine) {
      errors.push(`Line ${index + 1} exceeds ${maxCharsPerLine} characters (currently ${line.length}).`);
    }
  });

  return errors;
}

function clampNeonText(value: string, size: string, constraints: Record<string, { maxLines: number; maxCharsPerLine: number }>) {
  const { maxLines, maxCharsPerLine } = getNeonConstraints(size, constraints);
  const lines = value.split(/\r?\n/).map((line) => line.trim());
  const clamped = lines.slice(0, maxLines).map((line) => line.slice(0, maxCharsPerLine));
  return clamped.join("\n");
}

const shapeDescriptions: Record<string, string> = {
  Rectangle: "Backboard cut in a rectangle around your wording.",
  "Cut to shape": "Backboard cut closely around the outside of your wording.",
  "Pill Shape": "Backboard follows a pill silhouette with rounded ends.",
  Circle: "Backboard follows a circular shape around your wording.",
  Ornate: "Backboard uses a decorative edge around your wording.",
  "Ornate Shape": "Backboard uses a decorative edge around your wording.",
  "Rounded Rectengle": "Backboard cut in a rounded rectangle around your wording.",
  "Rounded Rectangle": "Backboard cut in a rounded rectangle around your wording.",
};

function normalizeNeonShapeValue(shape: string) {
  const trimmed = shape.trim();
  if (trimmed === "Ornate") return "Ornate Shape";
  if (trimmed === "Rounded Rectengle") return "Rounded Rectangle";
  return trimmed;
}

function buildNeonFontOptionsWithStyles(
  fonts: string[],
  fontStyleMap: Record<string, string>,
): NeonFontOption[] {
  return fonts.map((font) => {
    const fromConfig = normalizeFontFamilyCssValue(fontStyleMap[font] ?? "");
    const family = fromConfig.length > 0 ? fromConfig : (neonFontFamilyMap[font] ?? '"Trebuchet MS", "Segoe UI", sans-serif');
    return {
      value: font,
      preview: font,
      family,
    };
  });
}

function buildNeonColorOptionsWithHex(
  colors: string[],
  colorHexMap: Record<string, string>,
): NeonColorOption[] {
  return colors.map((color) => {
    const hex = colorHexMap[color] ?? neonColorMap[color]?.hex ?? "#fff6db";
    return {
      value: color,
      hex,
      glow: neonColorMap[color]?.glow ?? colorToGlow(hex),
    };
  });
}

function buildNeonShapeOptions(shapes: string[], descriptionMap: Record<string, string>): NeonShapeOption[] {
  return shapes.map((shape) => {
    const normalized = normalizeNeonShapeValue(shape);
    return {
      value: normalized,
      description:
        descriptionMap[normalized] ??
        descriptionMap[shape] ??
        shapeDescriptions[normalized] ??
        shapeDescriptions[shape] ??
        "Backboard shape applied around your wording.",
    };
  });
}

function sizeLabel(value: string) {
  if (/inch/i.test(value)) return value;
  return `${value} inch`;
}

function normalizeSizeKey(value: string) {
  return value.toLowerCase().replace(/\s+/g, "").replace(/inches?/g, "in").replace(/["']/g, "");
}

function resolveCanvasSizeDescription(
  size: string,
  descriptionMap: Record<string, string>,
  priceMap: Record<string, number>,
) {
  const direct = descriptionMap[size];
  if (direct) return direct;
  const normalizedSize = normalizeSizeKey(size);
  const matchedEntry = Object.entries(descriptionMap).find(
    ([key]) => normalizeSizeKey(key) === normalizedSize,
  );
  if (matchedEntry?.[1]) return matchedEntry[1];

  const delta = Number(priceMap[size] ?? 0);
  if (Number.isFinite(delta) && delta > 0) return `Price increase +$${delta}`;
  return "Standard size option.";
}

function resolveCanvasFrameDescription(
  frame: string,
  descriptionMap: Record<string, string>,
  priceMap: Record<string, number>,
) {
  const direct = descriptionMap[frame];
  if (direct) return direct;
  const delta = Number(priceMap[frame] ?? 0);
  if (Number.isFinite(delta) && delta > 0) return `Price increase +$${delta}`;
  if (Number.isFinite(delta) && delta === 0) return "Same price";
  return "Frame option.";
}

function getShapePreviewClass(shape: string) {
  const normalized = normalizeNeonShapeValue(shape);
  if (normalized === "Circle") return "rounded-full";
  if (normalized === "Pill Shape") return "rounded-[999px]";
  if (normalized === "Rounded Rectangle") return "rounded-2xl";
  if (normalized === "Cut to shape") return "rounded-[34%_27%_35%_24%/28%_34%_26%_35%]";
  if (normalized === "Ornate Shape") return "rounded-[12px]";
  return "rounded-md";
}

function getShapePreviewStyle(shape: string) {
  const normalized = normalizeNeonShapeValue(shape);
  if (normalized === "Cut to shape") {
    return { clipPath: "polygon(4% 18%, 12% 5%, 34% 2%, 57% 7%, 75% 4%, 92% 14%, 97% 31%, 95% 51%, 100% 69%, 92% 87%, 74% 96%, 55% 92%, 36% 98%, 18% 95%, 5% 82%, 2% 61%, 6% 42%)" };
  }
  if (normalized === "Ornate Shape") {
    return { clipPath: "polygon(8% 0, 92% 0, 100% 16%, 100% 84%, 92% 100%, 8% 100%, 0 84%, 0 16%)" };
  }
  return undefined;
}

function parseSimpleCanvasVariantTitle(title: string): { size: string; frame: string } | null {
  const cleaned = title.trim();
  if (!cleaned) return null;

  const parts = cleaned
    .split("/")
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length < 2) return null;

  const [size, ...frameParts] = parts;
  const frame = frameParts.join(" / ").trim();
  if (!size || !frame) return null;

  return { size, frame };
}

function parseSimpleNeonVariantTitle(title: string): { size: string; backing: string } | null {
  const parsed = parseSimpleCanvasVariantTitle(title);
  if (!parsed) return null;
  return {
    size: parsed.size,
    backing: parsed.frame,
  };
}

export function AddToCartForm({
  productId,
  productTitle,
  productType = "CANVAS",
  customizationType,
  basePrice,
  customizationConfig,
  variants,
  simpleNeonColorChoices = [],
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [uploading, setUploading] = useState(false);
  const isCustomProduct = customizationType !== "NONE";

  const normalizedConfig = useMemo(
    () => normalizeCustomizationConfig(customizationType, customizationConfig),
    [customizationConfig, customizationType],
  );

  const neonFontOptions = useMemo(
    () => buildNeonFontOptionsWithStyles(normalizedConfig.fonts, normalizedConfig.styleMaps.fonts),
    [normalizedConfig.fonts, normalizedConfig.styleMaps.fonts],
  );
  const neonColorOptions = useMemo(
    () => buildNeonColorOptionsWithHex(normalizedConfig.colors, normalizedConfig.styleMaps.colors),
    [normalizedConfig.colors, normalizedConfig.styleMaps.colors],
  );
  const neonShapeOptions = useMemo(
    () => buildNeonShapeOptions(normalizedConfig.shapes, normalizedConfig.descriptions.shapes),
    [normalizedConfig.descriptions.shapes, normalizedConfig.shapes],
  );

  const [variantId, setVariantId] = useState<string>(variants[0]?.id ?? "");
  const [simpleNeonColor, setSimpleNeonColor] = useState<string>(simpleNeonColorChoices[0] ?? "");
  const [quantity, setQuantity] = useState<number>(1);
  const [customDesignUrl, setCustomDesignUrl] = useState("");
  const [customDesignUrls, setCustomDesignUrls] = useState<string[]>([]);
  const [uploadedImageName, setUploadedImageName] = useState("");
  const [uploadedImageNames, setUploadedImageNames] = useState<string[]>([]);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const [localImagePreview, setLocalImagePreview] = useState("");

  const [instructions, setInstructions] = useState("");
  const [canvasSize, setCanvasSize] = useState(normalizedConfig.sizes[0] ?? "8 x 12 inches");
  const [frameOption, setFrameOption] = useState(normalizedConfig.frames[0] ?? "Without Frame (Rolled)");

  const [neonText, setNeonText] = useState("NEON");
  const [neonTextErrors, setNeonTextErrors] = useState<string[]>([]);
  const [fontFamily, setFontFamily] = useState(normalizedConfig.fonts[0] ?? "Signature");
  const [fontSize, setFontSize] = useState(normalizedConfig.sizes[0] ?? "18");
  const [fontColor, setFontColor] = useState(normalizedConfig.colors[0] ?? "Hot Pink");
  const [backgroundShape, setBackgroundShape] = useState(normalizeNeonShapeValue(normalizedConfig.shapes[0] ?? "Rectangle"));

  const simpleCanvasVariants = useMemo<SimpleCanvasVariant[]>(() => {
    return variants
      .map((variant) => {
        const parsed = parseSimpleCanvasVariantTitle(variant.title);
        if (!parsed) return null;
        return {
          variantId: variant.id,
          size: parsed.size,
          frame: parsed.frame,
        };
      })
      .filter((entry): entry is SimpleCanvasVariant => Boolean(entry));
  }, [variants]);

  const canSplitSimpleCanvasVariant =
    customizationType === "NONE" &&
    productType === "CANVAS" &&
    variants.length > 0 &&
    simpleCanvasVariants.length === variants.length;

  const simpleCanvasSizes = useMemo(
    () => Array.from(new Set(simpleCanvasVariants.map((entry) => entry.size))),
    [simpleCanvasVariants],
  );
  const simpleCanvasFrames = useMemo(
    () => Array.from(new Set(simpleCanvasVariants.map((entry) => entry.frame))),
    [simpleCanvasVariants],
  );

  const [simpleCanvasSize, setSimpleCanvasSize] = useState<string>(simpleCanvasSizes[0] ?? "");
  const [simpleCanvasFrame, setSimpleCanvasFrame] = useState<string>(simpleCanvasFrames[0] ?? "");

  const simpleNeonVariants = useMemo<SimpleNeonVariant[]>(() => {
    return variants
      .map((variant) => {
        const parsed = parseSimpleNeonVariantTitle(variant.title);
        if (!parsed) return null;
        return {
          variantId: variant.id,
          size: parsed.size,
          backing: parsed.backing,
        };
      })
      .filter((entry): entry is SimpleNeonVariant => Boolean(entry));
  }, [variants]);

  const canSplitSimpleNeonVariant =
    customizationType === "NONE" &&
    productType === "NEON" &&
    variants.length > 0 &&
    simpleNeonVariants.length === variants.length;

  const simpleNeonSizes = useMemo(
    () => Array.from(new Set(simpleNeonVariants.map((entry) => entry.size))),
    [simpleNeonVariants],
  );
  const simpleNeonBackings = useMemo(
    () => Array.from(new Set(simpleNeonVariants.map((entry) => entry.backing))),
    [simpleNeonVariants],
  );

  const [simpleNeonSize, setSimpleNeonSize] = useState<string>(simpleNeonSizes[0] ?? "");
  const [simpleNeonBacking, setSimpleNeonBacking] = useState<string>(simpleNeonBackings[0] ?? "");

  useEffect(() => {
    if (variants.length > 0 && !variantId) {
      setVariantId(variants[0].id);
    }
  }, [variantId, variants]);

  useEffect(() => {
    if (!canSplitSimpleCanvasVariant) return;
    const selectedVariant = variants.find((variant) => variant.id === variantId) ?? variants[0];
    const parsed = selectedVariant ? parseSimpleCanvasVariantTitle(selectedVariant.title) : null;

    const nextSize =
      parsed?.size && simpleCanvasSizes.includes(parsed.size)
        ? parsed.size
        : simpleCanvasSizes[0] ?? "";
    const nextFrame =
      parsed?.frame && simpleCanvasFrames.includes(parsed.frame)
        ? parsed.frame
        : simpleCanvasFrames[0] ?? "";

    setSimpleCanvasSize((prev) => (prev === nextSize ? prev : nextSize));
    setSimpleCanvasFrame((prev) => (prev === nextFrame ? prev : nextFrame));
  }, [canSplitSimpleCanvasVariant, variantId, variants, simpleCanvasFrames, simpleCanvasSizes]);

  useEffect(() => {
    if (!canSplitSimpleCanvasVariant) return;
    if (!simpleCanvasSize || !simpleCanvasFrame) return;

    const exactMatch = simpleCanvasVariants.find(
      (entry) => entry.size === simpleCanvasSize && entry.frame === simpleCanvasFrame,
    );
    const fallbackBySize = simpleCanvasVariants.find((entry) => entry.size === simpleCanvasSize);
    const fallbackByFrame = simpleCanvasVariants.find((entry) => entry.frame === simpleCanvasFrame);
    const fallback = exactMatch ?? fallbackBySize ?? fallbackByFrame ?? simpleCanvasVariants[0];

    if (fallback && fallback.variantId !== variantId) {
      setVariantId(fallback.variantId);
    }
  }, [canSplitSimpleCanvasVariant, simpleCanvasFrame, simpleCanvasSize, simpleCanvasVariants, variantId]);

  useEffect(() => {
    if (!canSplitSimpleNeonVariant) return;
    const selectedVariant = variants.find((variant) => variant.id === variantId) ?? variants[0];
    const parsed = selectedVariant ? parseSimpleNeonVariantTitle(selectedVariant.title) : null;

    const nextSize =
      parsed?.size && simpleNeonSizes.includes(parsed.size)
        ? parsed.size
        : simpleNeonSizes[0] ?? "";
    const nextBacking =
      parsed?.backing && simpleNeonBackings.includes(parsed.backing)
        ? parsed.backing
        : simpleNeonBackings[0] ?? "";

    setSimpleNeonSize((prev) => (prev === nextSize ? prev : nextSize));
    setSimpleNeonBacking((prev) => (prev === nextBacking ? prev : nextBacking));
  }, [canSplitSimpleNeonVariant, variantId, variants, simpleNeonBackings, simpleNeonSizes]);

  useEffect(() => {
    if (!canSplitSimpleNeonVariant) return;
    if (!simpleNeonSize || !simpleNeonBacking) return;

    const exactMatch = simpleNeonVariants.find(
      (entry) => entry.size === simpleNeonSize && entry.backing === simpleNeonBacking,
    );
    const fallbackBySize = simpleNeonVariants.find((entry) => entry.size === simpleNeonSize);
    const fallbackByBacking = simpleNeonVariants.find((entry) => entry.backing === simpleNeonBacking);
    const fallback = exactMatch ?? fallbackBySize ?? fallbackByBacking ?? simpleNeonVariants[0];

    if (fallback && fallback.variantId !== variantId) {
      setVariantId(fallback.variantId);
    }
  }, [canSplitSimpleNeonVariant, simpleNeonBacking, simpleNeonSize, simpleNeonVariants, variantId]);

  useEffect(() => {
    if (simpleNeonColorChoices.length === 0) {
      setSimpleNeonColor("");
      return;
    }
    setSimpleNeonColor((prev) => (simpleNeonColorChoices.includes(prev) ? prev : simpleNeonColorChoices[0]));
  }, [simpleNeonColorChoices]);

  useEffect(() => {
    if (customizationType !== "NONE" || productType !== "NEON") return;
    const selectedVariant = variants.find((variant) => variant.id === variantId) ?? variants[0];
    window.dispatchEvent(
      new CustomEvent("simple-neon-color-update", {
        detail: { variantTitle: selectedVariant?.title ?? "", selectedColor: simpleNeonColor },
      }),
    );
  }, [customizationType, productType, simpleNeonColor, variantId, variants]);

  useEffect(() => {
    if (customizationType === "CANVAS") {
      setCanvasSize((prev) => (normalizedConfig.sizes.includes(prev) ? prev : normalizedConfig.sizes[0] ?? ""));
      setFrameOption((prev) => (normalizedConfig.frames.includes(prev) ? prev : normalizedConfig.frames[0] ?? ""));
    }

    if (customizationType === "NEON") {
      setFontFamily((prev) => (normalizedConfig.fonts.includes(prev) ? prev : normalizedConfig.fonts[0] ?? ""));
      setFontColor((prev) => (normalizedConfig.colors.includes(prev) ? prev : normalizedConfig.colors[0] ?? ""));
      setFontSize((prev) => (normalizedConfig.sizes.includes(prev) ? prev : normalizedConfig.sizes[0] ?? ""));
      setBackgroundShape((prev) => {
        const normalizedPrev = normalizeNeonShapeValue(prev);
        const normalizedShapes = normalizedConfig.shapes.map(normalizeNeonShapeValue);
        return normalizedShapes.includes(normalizedPrev) ? normalizedPrev : normalizedShapes[0] ?? "";
      });
    }
  }, [customizationType, normalizedConfig.colors, normalizedConfig.fonts, normalizedConfig.frames, normalizedConfig.shapes, normalizedConfig.sizes]);

  const selectedNeonColor = useMemo(
    () => neonColorOptions.find((option) => option.value === fontColor) ?? neonColorOptions[0],
    [fontColor, neonColorOptions],
  );
  const selectedNeonFont = useMemo(
    () => neonFontOptions.find((option) => option.value === fontFamily) ?? neonFontOptions[0],
    [fontFamily, neonFontOptions],
  );

  const activeNeonConstraints = useMemo(
    () => getNeonConstraints(fontSize, normalizedConfig.neonSizeConstraints),
    [fontSize, normalizedConfig.neonSizeConstraints],
  );

  useEffect(() => {
    const errors = validateNeonText(neonText, fontSize, normalizedConfig.neonSizeConstraints);
    setNeonTextErrors(errors);
  }, [neonText, fontSize, normalizedConfig.neonSizeConstraints]);

  function handleNeonTextChange(value: string) {
    setNeonText(value);
    const errors = validateNeonText(value, fontSize, normalizedConfig.neonSizeConstraints);
    setNeonTextErrors(errors);
  }

  useEffect(() => {
    if (customizationType !== "NEON" || !selectedNeonColor || !selectedNeonFont) return;

    window.dispatchEvent(
      new CustomEvent("neon-preview-update", {
        detail: {
          neonText,
          fontFamily,
          fontSize,
          fontColor,
          backgroundShape,
          selectedNeonColor,
          selectedNeonFont,
          selectedNeonSize: { title: sizeLabel(fontSize) },
          selectedNeonConstraints: normalizedConfig.neonSizeConstraints,
        },
      }),
    );
  }, [
    backgroundShape,
    customizationType,
    fontColor,
    fontFamily,
    fontSize,
    neonText,
    selectedNeonColor,
    selectedNeonFont,
  ]);

  const customizationPayload = useMemo(() => {
    if (customizationType === "CANVAS") {
      return {
        shape: normalizedConfig.shapes[0] ?? "Popular Sizes",
        size: canvasSize,
        frameOption,
        instructions,
        uploadedImageName: uploadedImageName || undefined,
      };
    }

    if (customizationType === "NEON") {
      return {
        text: neonText,
        instructions,
        font: fontFamily,
        color: fontColor,
        sizeInch: fontSize,
        backboardShape: backgroundShape,
        uploadedImageName: uploadedImageName || undefined,
      };
    }

    return undefined;
  }, [
    backgroundShape,
    canvasSize,
    customizationType,
    fontColor,
    fontFamily,
    fontSize,
    frameOption,
    instructions,
    normalizedConfig.shapes,
    neonText,
    uploadedImageName,
  ]);

  const customUnitPrice = useMemo(() => {
    if (!isCustomProduct) return 0;
    return calculateCustomizationUnitPrice({
      basePrice,
      customizationType,
      customizationConfig,
      customizationPayload: customizationPayload ?? null,
    });
  }, [basePrice, customizationConfig, customizationPayload, customizationType, isCustomProduct]);

  const activeVariant = variants.find((variant) => variant.id === variantId) ?? variants[0];
  const effectiveQuantity = isCustomProduct ? 1 : quantity;
  const unitPrice = isCustomProduct ? customUnitPrice : activeVariant?.price ?? basePrice;
  const totalPrice = unitPrice * effectiveQuantity;

  useEffect(() => {
    if (customizationType !== "NEON") return;
    window.dispatchEvent(
      new CustomEvent("neon-price-update", {
        detail: { unitPrice },
      }),
    );
  }, [customizationType, unitPrice]);

  async function uploadDesignFiles(files: FileList | null) {
    setUploadErrors([]);
    if (!files || files.length === 0) return;
    if (files.length > MAX_PRODUCT_UPLOAD_FILES) {
      setUploadErrors([`You can upload maximum ${MAX_PRODUCT_UPLOAD_FILES} files.`]);
      return;
    }

    const selectedFiles = Array.from(files);
    const validationErrors: string[] = [];
    for (const file of selectedFiles) {
      if (!isAllowedProductUploadFile(file)) {
        validationErrors.push(`"${file.name}" is not allowed. Use PNG, JPG/JPEG, or PDF.`);
        continue;
      }
      if (file.size > MAX_PRODUCT_UPLOAD_SIZE_BYTES) {
        validationErrors.push(`"${file.name}" exceeds 5 MB limit.`);
      }
    }
    if (validationErrors.length > 0) {
      setUploadErrors(validationErrors);
      return;
    }

    setUploading(true);
    try {
      const uploaded: Array<{ name: string; url: string }> = [];
      for (const file of selectedFiles) {
        const formData = new FormData();
        formData.append("file", file);

        const res = await fetch("/api/uploads/image", {
          method: "POST",
          body: formData,
        });

        const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
        if (!res.ok || !body.url) {
          throw new Error(body.error ?? `Upload failed for ${file.name}.`);
        }
        uploaded.push({ name: file.name, url: body.url });
      }

      setCustomDesignUrls((prev) => [...prev, ...uploaded.map((item) => item.url)].slice(0, MAX_PRODUCT_UPLOAD_FILES));
      setUploadedImageNames((prev) => [...prev, ...uploaded.map((item) => item.name)].slice(0, MAX_PRODUCT_UPLOAD_FILES));
      setCustomDesignUrl((prev) => prev || uploaded[0]?.url || "");
      setUploadedImageName((prev) => prev || uploaded[0]?.name || "");

      const firstImageFile = selectedFiles.find((file) => file.type.startsWith("image/"));
      if (firstImageFile) {
        setLocalImagePreview(URL.createObjectURL(firstImageFile));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed.";
      setUploadErrors([message]);
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (neonTextErrors.length > 0) {
      alert("Please fix the neon text errors before adding to cart.");
      return;
    }

    startTransition(async () => {
      const nextPayload = customizationPayload
        ? {
            ...customizationPayload,
            calculatedUnitPrice: unitPrice,
          }
        : undefined;
      const simpleNeonPayload =
        customizationType === "NONE" && productType === "NEON" && simpleNeonColor
          ? {
              selectedColor: simpleNeonColor,
              instructions: instructions.trim() || undefined,
              uploadedDesignUrls: customDesignUrls.length > 0 ? customDesignUrls : undefined,
            }
          : customizationType === "NONE" && instructions.trim()
            ? { instructions: instructions.trim() }
            : undefined;

      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          variantId: isCustomProduct ? undefined : variantId || undefined,
          quantity: isCustomProduct ? 1 : quantity,
          customizationPayload:
            nextPayload
              ? {
                  ...nextPayload,
                  uploadedDesignUrls: customDesignUrls.length > 0 ? customDesignUrls : undefined,
                }
              : simpleNeonPayload,
          customDesignUrl: customDesignUrl || undefined,
        }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        alert(body.error ?? "Failed to add item to cart.");
        return;
      }

      router.push("/cart");
      router.refresh();
    });
  }

  function onFormKeyDown(event: React.KeyboardEvent<HTMLFormElement>) {
    if (event.key !== "Enter") return;

    const target = event.target as HTMLElement;
    if (target instanceof HTMLTextAreaElement) return;
    if (target instanceof HTMLButtonElement) return;

    if (target instanceof HTMLInputElement) {
      const type = (target.type || "text").toLowerCase();
      if (type === "submit" || type === "button" || type === "checkbox" || type === "radio") {
        return;
      }
    }

    // Prevent implicit submit when pressing Enter while filling customization fields.
    event.preventDefault();
  }

  return (
    <form onSubmit={onSubmit} onKeyDown={onFormKeyDown} className="space-y-4 rounded-xl border border-zinc-200 p-4">
      <h2 className="text-lg font-semibold">Customize & Add to Cart</h2>
      <p className="text-sm text-zinc-600">{productTitle}</p>

      {!isCustomProduct && variants.length > 0 && (
        <>
          {productType === "NEON" && customizationType === "NONE" && simpleNeonColorChoices.length > 0 && (
            <div className="space-y-2">
              <span className="block text-sm font-medium">Color</span>
              <div className="flex flex-wrap gap-2">
                {simpleNeonColorChoices.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSimpleNeonColor(color)}
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium ${
                      simpleNeonColor === color
                        ? "border-[var(--brand-pink)] bg-white text-zinc-900"
                        : "border-zinc-300 bg-zinc-100 text-zinc-700 hover:border-zinc-500"
                    }`}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-zinc-300"
                      style={{ backgroundColor: resolveColorDotHex(color) }}
                    />
                    {color}
                  </button>
                ))}
              </div>
            </div>
          )}

          {canSplitSimpleCanvasVariant ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Size Selection</span>
                <select
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={simpleCanvasSize}
                  onChange={(e) => setSimpleCanvasSize(e.target.value)}
                >
                  {simpleCanvasSizes.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Frame Selection</span>
                <select
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={simpleCanvasFrame}
                  onChange={(e) => setSimpleCanvasFrame(e.target.value)}
                >
                  {simpleCanvasFrames.map((frame) => (
                    <option key={frame} value={frame}>
                      {frame}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : canSplitSimpleNeonVariant ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Size Selection</span>
                <select
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={simpleNeonSize}
                  onChange={(e) => setSimpleNeonSize(e.target.value)}
                >
                  {simpleNeonSizes.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium">Backing Selection</span>
                <select
                  className="w-full rounded-md border border-zinc-300 px-3 py-2"
                  value={simpleNeonBacking}
                  onChange={(e) => setSimpleNeonBacking(e.target.value)}
                >
                  {simpleNeonBackings.map((backing) => (
                    <option key={backing} value={backing}>
                      {backing}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Variant</span>
              <select
                className="w-full rounded-md border border-zinc-300 px-3 py-2"
                value={variantId}
                onChange={(e) => setVariantId(e.target.value)}
              >
                {variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}

      {!isCustomProduct && (
        <>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Quantity</span>
            <input
              type="number"
              min={1}
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              value={quantity}
              onChange={(e) => setQuantity(Math.max(1, Number(e.target.value) || 1))}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Instructions (optional)</span>
            <textarea
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Any note for this order (placement, finishing preference, etc.)"
            />
          </label>
        </>
      )}

      {customizationType === "CANVAS" && (
        <div className="space-y-4 rounded-md border border-zinc-200 bg-zinc-50 p-4">
          <div>
            <p className="text-sm font-semibold">Step 1: Select Size</p>
            <p className="mt-1 text-xs text-zinc-600">Selected: {canvasSize}</p>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {normalizedConfig.sizes.map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setCanvasSize(size)}
                  className={`rounded-md border p-3 text-left ${
                    canvasSize === size
                      ? "border-black bg-black text-white"
                      : "border-zinc-300 bg-white text-zinc-900 hover:border-zinc-500"
                  }`}
                >
                  <p className="text-sm font-semibold">{sizeLabel(size)}</p>
                  <p className={`mt-1 text-xs ${canvasSize === size ? "text-zinc-200" : "text-zinc-500"}`}>
                    {resolveCanvasSizeDescription(
                      size,
                      normalizedConfig.descriptions.sizes,
                      normalizedConfig.priceAdjustments.sizes,
                    )}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {normalizedConfig.frames.length > 0 && (
            <div>
              <p className="text-sm font-semibold">Step 2: Frame</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {normalizedConfig.frames.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setFrameOption(option)}
                    className={`rounded-md border p-3 text-left ${
                      frameOption === option
                        ? "border-black bg-black text-white"
                        : "border-zinc-300 bg-white text-zinc-900 hover:border-zinc-500"
                    }`}
                  >
                    <p className="text-sm font-semibold">{option}</p>
                    <p className={`mt-1 text-xs ${frameOption === option ? "text-zinc-200" : "text-zinc-500"}`}>
                      {resolveCanvasFrameDescription(
                        option,
                        normalizedConfig.descriptions.frames,
                        normalizedConfig.priceAdjustments.frames,
                      )}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="block">
            <span className="mb-1 block text-sm font-medium">Enter instructions for your order</span>
            <textarea
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Tell us orientation, crop preference, frame notes, or any special requests."
            />
          </label>

          {normalizedConfig.allowUpload && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Photo Upload</span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                multiple
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
                onChange={(event) => {
                  void uploadDesignFiles(event.target.files);
                }}
              />
              {uploading && <p className="mt-1 text-xs text-zinc-600">Uploading image...</p>}
              {customDesignUrl && (
                <p className="mt-1 text-xs text-emerald-700">
                  Uploaded {uploadedImageNames.length || 1} file(s): {(uploadedImageNames[0] || uploadedImageName || "File ready")}
                </p>
              )}
              <p className="mt-1 text-xs text-zinc-500">Max 10 files, each up to 5 MB. Allowed: PNG, JPG, PDF.</p>
              {uploadErrors.length > 0 && (
                <ul className="mt-2 space-y-1 rounded-md border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">
                  {uploadErrors.map((errorText) => (
                    <li key={errorText}>{errorText}</li>
                  ))}
                </ul>
              )}
              {localImagePreview && (
                <div className="mt-3 overflow-hidden rounded-md border border-zinc-200 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={localImagePreview} alt="Uploaded preview" className="h-40 w-full object-cover" />
                </div>
              )}
            </label>
          )}
        </div>
      )}

      {customizationType === "NEON" && (
        <div className="space-y-4 rounded-md border border-zinc-200 bg-zinc-50 p-4">
          <div className="space-y-2">
            <p className="text-sm font-semibold">Step 1: Design Your Neon Text</p>
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Start Typing</span>
              <textarea
                className="w-full resize-y rounded-md border border-zinc-300 bg-white px-3 py-2"
                rows={Math.min(5, Math.max(2, activeNeonConstraints.maxLines))}
                value={neonText}
                onChange={(e) => handleNeonTextChange(e.target.value)}
                placeholder="Type your neon text (Enter for new line)..."
              />
              <p className="mt-1 text-xs text-zinc-500">
                {`Allowed for ${sizeLabel(fontSize)}: ${activeNeonConstraints.maxLines} line${activeNeonConstraints.maxLines === 1 ? "" : "s"}, up to ${activeNeonConstraints.maxCharsPerLine} characters per line.`}
              </p>
            </label>
            {neonTextErrors.length > 0 && (
              <div className="rounded-md border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">
                {neonTextErrors.map((errorMessage, index) => (
                  <p key={`${errorMessage}-${index}`} className="leading-tight">
                    {errorMessage}
                  </p>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <p className="text-sm font-semibold sm:col-span-2">Step 2: Choose Size</p>
            {normalizedConfig.sizes.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setFontSize(size)}
                className={`rounded-md border p-3 text-left ${
                  fontSize === size
                    ? "border-black bg-black text-white"
                    : "border-zinc-300 bg-white text-zinc-900 hover:border-zinc-500"
                }`}
              >
                <p className="text-sm font-semibold">{sizeLabel(size)}</p>
                <p className={`mt-1 text-xs ${fontSize === size ? "text-zinc-200" : "text-zinc-500"}`}>
                  {normalizedConfig.descriptions.sizes[size] ?? neonSizeHelperMap[size] ?? "Custom text size option."}
                </p>
              </button>
            ))}
          </div>

          <div>
            <p className="text-sm font-semibold">Step 3: Choose Font</p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {neonFontOptions.map((font) => (
                <button
                  key={font.value}
                  type="button"
                  onClick={() => setFontFamily(font.value)}
                  className={`rounded-md border px-3 py-2 text-left text-sm ${
                    fontFamily === font.value
                      ? "border-black bg-[var(--brand-yellow)]"
                      : "border-zinc-300 bg-white hover:border-zinc-500"
                  }`}
                >
                  <span style={{ fontFamily: font.family }}>{font.preview}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold">Step 4: Choose Color</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {neonColorOptions.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => setFontColor(color.value)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium ${
                    fontColor === color.value
                      ? "border-black bg-white"
                      : "border-zinc-300 bg-zinc-100 hover:border-zinc-500"
                  }`}
                >
                  <span className="h-3 w-3 rounded-full border border-zinc-300" style={{ backgroundColor: color.hex }} />
                  {color.value}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-semibold">Step 5: Select Backboard Shape</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {neonShapeOptions.map((shape) => (
                <button
                  key={shape.value}
                  type="button"
                  onClick={() => setBackgroundShape(shape.value)}
                  className={`w-full rounded-md border p-3 text-left ${
                    backgroundShape === shape.value
                      ? "border-black bg-white"
                      : "border-zinc-300 bg-zinc-100 hover:border-zinc-500"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`h-8 w-12 border border-zinc-500 bg-zinc-900/40 ${getShapePreviewClass(shape.value)}`}
                      style={getShapePreviewStyle(shape.value)}
                    />
                    <p className="text-sm font-semibold">{shape.value}</p>
                  </div>
                  <p className="mt-1 text-xs text-zinc-600">{shape.description}</p>
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="mb-1 block text-sm font-medium">Instructions (optional)</span>
            <textarea
              className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2"
              rows={3}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Share installation notes, preferred placement, or wiring details."
            />
          </label>

          {normalizedConfig.allowUpload && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium">Upload Pre-made Neon Design (optional)</span>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.pdf,image/png,image/jpeg,application/pdf"
                multiple
                className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm"
                onChange={(event) => {
                  void uploadDesignFiles(event.target.files);
                }}
              />
              {uploading && <p className="mt-1 text-xs text-zinc-600">Uploading image...</p>}
              {customDesignUrl && (
                <p className="mt-1 text-xs text-emerald-700">
                  Uploaded {uploadedImageNames.length || 1} file(s): {(uploadedImageNames[0] || uploadedImageName || "Design ready")}
                </p>
              )}
              <p className="mt-1 text-xs text-zinc-500">Max 10 files, each up to 5 MB. Allowed: PNG, JPG, PDF.</p>
              {uploadErrors.length > 0 && (
                <ul className="mt-2 space-y-1 rounded-md border border-rose-200 bg-rose-50 p-2 text-xs text-rose-700">
                  {uploadErrors.map((errorText) => (
                    <li key={errorText}>{errorText}</li>
                  ))}
                </ul>
              )}
              {localImagePreview && (
                <div className="mt-3 overflow-hidden rounded-md border border-zinc-200 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={localImagePreview} alt="Uploaded preview" className="h-40 w-full object-cover" />
                </div>
              )}
            </label>
          )}
        </div>
      )}

      <div className="rounded-md border border-zinc-200 bg-zinc-50 p-3">
        <p className="text-lg font-semibold">{formatMoney(totalPrice, "CAD", "en-CA")}</p>
        <p className="text-xs text-zinc-600">Tax included. Free shipping over CA$99.</p>
      </div>

      <button
        type="submit"
        disabled={pending || uploading}
        className="w-full rounded-md bg-lime-500 px-4 py-3 text-sm font-semibold tracking-[0.18em] text-black uppercase disabled:opacity-60"
      >
        {pending ? "Adding..." : "Add To Cart"}
      </button>

      {customizationType === "CANVAS" && (
        <a
          href={`https://wa.me/?text=${encodeURIComponent(
            `Hi, I want to order "${productTitle}" with size "${canvasSize}", frame "${frameOption}".`,
          )}`}
          target="_blank"
          rel="noreferrer"
          className="block w-full rounded-md border border-zinc-400 bg-white px-4 py-3 text-center text-sm font-semibold tracking-[0.14em] uppercase"
        >
          Order on WhatsApp
        </a>
      )}
    </form>
  );
}
