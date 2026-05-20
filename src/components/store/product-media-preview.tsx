"use client";

import { useEffect, useMemo, useState } from "react";
import { formatMoney } from "@/src/lib/utils/money";
import { getNeonConstraints as getNeonConstraintsFromConfig } from "@/src/lib/customization/pricing";

type ProductMediaPreviewProps = {
  productType?: "CANVAS" | "NEON";
  customizationType: "NONE" | "CANVAS" | "NEON";
  productTitle: string;
  imageUrl?: string;
  gallery?: Array<{ id: string; url: string; alt?: string | null; publicId?: string | null }>;
};

type NeonPreviewDetail = {
  neonText: string;
  fontFamily: string;
  fontSize: string;
  fontColor: string;
  backgroundShape: string;
  selectedNeonColor: { hex: string; glow: string };
  selectedNeonFont: { family: string };
  selectedNeonSize: { title: string };
  selectedNeonConstraints?: Record<string, { maxLines: number; maxCharsPerLine: number }>;
};

const defaultNeonState: NeonPreviewDetail = {
  neonText: "NEON",
  fontFamily: "Signature",
  fontSize: "18",
  fontColor: "Hot Pink",
  backgroundShape: "Rectangle",
  selectedNeonColor: { hex: "#ff4dbe", glow: "rgba(255, 77, 190, 0.85)" },
  selectedNeonFont: { family: '"Brush Script MT", "Segoe Script", cursive' },
  selectedNeonSize: { title: "18 inch (Small)" },
};

function parseNeonDimensions(sizeLabel: string, fallbackSize: string) {
  const source = `${sizeLabel} ${fallbackSize}`.trim();
  const pairMatch = source.match(/(\d+(?:\.\d+)?)\s*[xX]\s*(\d+(?:\.\d+)?)/);
  if (pairMatch) {
    const widthIn = Number(pairMatch[1]);
    const heightIn = Number(pairMatch[2]);
    if (Number.isFinite(widthIn) && Number.isFinite(heightIn) && widthIn > 0 && heightIn > 0) {
      return { widthIn, heightIn };
    }
  }

  const singleMatch = source.match(/(\d+(?:\.\d+)?)/);
  const base = singleMatch ? Number(singleMatch[1]) : Number(fallbackSize);
  const safeBase = Number.isFinite(base) && base > 0 ? base : 18;

  // Approximation for text-style neon signs when only one size value exists.
  const widthIn = Math.max(12, Math.round(safeBase * 2));
  const heightIn = Math.max(4, Math.round(safeBase / 2));
  return { widthIn, heightIn };
}

function formatCentimeter(valueInch: number) {
  return Math.round(valueInch * 2.54);
}

function formatMeter(valueInch: number) {
  return (valueInch * 0.0254).toFixed(2);
}

function normalizeNeonShape(shape: string) {
  const trimmed = shape.trim();
  if (trimmed === "Ornate") return "Ornate Shape";
  if (trimmed === "Rounded Rectengle") return "Rounded Rectangle";
  return trimmed;
}

function getNeonShapeClass(shape: string) {
  const normalized = normalizeNeonShape(shape);
  if (normalized === "Circle") return "rounded-full";
  if (normalized === "Pill Shape") return "rounded-[999px]";
  if (normalized === "Rounded Rectangle") return "rounded-3xl";
  if (normalized === "Cut to shape") return "rounded-[34%_27%_35%_24%/28%_34%_26%_35%]";
  if (normalized === "Ornate Shape") return "rounded-[20px]";
  return "rounded-md";
}

function getNeonShapeStyle(shape: string) {
  const normalized = normalizeNeonShape(shape);
  if (normalized === "Cut to shape") {
    return { clipPath: "polygon(3% 22%, 11% 8%, 26% 3%, 44% 6%, 58% 2%, 75% 8%, 91% 5%, 98% 20%, 95% 36%, 100% 54%, 96% 72%, 88% 88%, 71% 96%, 53% 94%, 36% 98%, 20% 93%, 8% 82%, 3% 66%, 1% 47%, 4% 32%)" };
  }
  if (normalized === "Ornate Shape") {
    return { clipPath: "polygon(8% 0, 92% 0, 100% 16%, 100% 84%, 92% 100%, 8% 100%, 0 84%, 0 16%)" };
  }
  return undefined;
}

function getNeonConstraints(size: string, constraints?: Record<string, { maxLines: number; maxCharsPerLine: number }>) {
  return getNeonConstraintsFromConfig(size, constraints ?? undefined);
}

function clampNeonPreviewText(value: string, size: string, constraints?: Record<string, { maxLines: number; maxCharsPerLine: number }>) {
  const { maxLines, maxCharsPerLine } = getNeonConstraints(size, constraints);
  const lines = value.split(/\r?\n/).map((line) => line.trim());
  const clampedLines = lines.slice(0, maxLines).map((line) => line.slice(0, maxCharsPerLine));
  return clampedLines.join("\n");
}

function normalizeColorKey(value: string) {
  return value.trim().toLowerCase();
}

function extractColorTag(raw: string | null | undefined) {
  const source = (raw ?? "").trim();
  if (!source) return null;
  const match = source.match(/(?:^|\[|\||\s)color\s*[:=]\s*([^\]\|]+)/i);
  if (!match?.[1]) return null;
  return normalizeColorKey(match[1]);
}

export function ProductMediaPreview({
  productType = "CANVAS",
  customizationType,
  productTitle,
  imageUrl,
  gallery = [],
}: ProductMediaPreviewProps) {
  const [neonState, setNeonState] = useState<NeonPreviewDetail>(defaultNeonState);
  const [neonUnitPrice, setNeonUnitPrice] = useState<number | null>(null);
  const [simpleNeonVariantTitle, setSimpleNeonVariantTitle] = useState("");
  const [simpleNeonSelectedColor, setSimpleNeonSelectedColor] = useState("");
  const images = useMemo(() => {
    const source = gallery.length > 0 ? gallery : imageUrl ? [{ id: "primary", url: imageUrl, alt: productTitle }] : [];
    const seen = new Set<string>();
    return source.filter((entry) => {
      if (!entry?.url || seen.has(entry.url)) return false;
      seen.add(entry.url);
      return true;
    });
  }, [gallery, imageUrl, productTitle]);
  const parsedNeonImages = useMemo(
    () =>
      images.map((entry) => ({
        ...entry,
        colorKey: extractColorTag(entry.alt) ?? extractColorTag(entry.publicId),
      })),
    [images],
  );
  const nonColorGalleryImages = useMemo(
    () => parsedNeonImages.filter((entry) => !entry.colorKey),
    [parsedNeonImages],
  );
  const neonColorImageMap = useMemo(() => {
    const map = new Map<string, (typeof parsedNeonImages)[number]>();
    for (const entry of parsedNeonImages) {
      if (!entry.colorKey || map.has(entry.colorKey)) continue;
      map.set(entry.colorKey, entry);
    }
    return map;
  }, [parsedNeonImages]);
  const [activeIndex, setActiveIndex] = useState(0);
  const safeActiveIndex = Math.min(activeIndex, Math.max(nonColorGalleryImages.length - 1, 0));

  useEffect(() => {
    if (customizationType !== "NEON") return;
    const handler = (event: Event) => {
      const customEvent = event as CustomEvent<NeonPreviewDetail>;
      if (!customEvent.detail) return;
      setNeonState((prev) => ({ ...prev, ...customEvent.detail }));
    };
    window.addEventListener("neon-preview-update", handler as EventListener);
    return () => window.removeEventListener("neon-preview-update", handler as EventListener);
  }, [customizationType]);

  useEffect(() => {
    if (customizationType !== "NONE" || productType !== "NEON") return;
    const handler = (event: Event) => {
      const customEvent = event as CustomEvent<{ variantTitle?: string; selectedColor?: string }>;
      setSimpleNeonVariantTitle(customEvent.detail?.variantTitle ?? "");
      setSimpleNeonSelectedColor(customEvent.detail?.selectedColor ?? "");
    };
    window.addEventListener("simple-neon-color-update", handler as EventListener);
    return () => window.removeEventListener("simple-neon-color-update", handler as EventListener);
  }, [customizationType, productType]);

  useEffect(() => {
    if (customizationType !== "NEON") return;
    const handler = (event: Event) => {
      const customEvent = event as CustomEvent<{ unitPrice?: number }>;
      if (typeof customEvent.detail?.unitPrice !== "number") return;
      setNeonUnitPrice(customEvent.detail.unitPrice);
    };
    window.addEventListener("neon-price-update", handler as EventListener);
    return () => window.removeEventListener("neon-price-update", handler as EventListener);
  }, [customizationType]);

  const isCutToShape = useMemo(() => normalizeNeonShape(neonState.backgroundShape) === "Cut to shape", [neonState.backgroundShape]);
  const shapeClass = useMemo(
    () => (isCutToShape ? "" : getNeonShapeClass(neonState.backgroundShape)),
    [isCutToShape, neonState.backgroundShape],
  );

  const dimensions = useMemo(
    () => parseNeonDimensions(neonState.selectedNeonSize.title, neonState.fontSize),
    [neonState.fontSize, neonState.selectedNeonSize.title],
  );
  const widthCm = formatCentimeter(dimensions.widthIn);
  const heightCm = formatCentimeter(dimensions.heightIn);
  const widthM = formatMeter(dimensions.widthIn);
  const heightM = formatMeter(dimensions.heightIn);
  const selectedSizeLabel = `${dimensions.widthIn}x${dimensions.heightIn} inch`;
  const neonFontMaxPx = Math.max(42, Number(neonState.fontSize) + 30);
  const simpleNeonSelectedImage = useMemo(() => {
    const selectedColorKey = normalizeColorKey(simpleNeonSelectedColor);
    if (selectedColorKey && neonColorImageMap.has(selectedColorKey)) {
      return neonColorImageMap.get(selectedColorKey) ?? null;
    }
    const lowerTitle = simpleNeonVariantTitle.trim().toLowerCase();
    if (lowerTitle) {
      for (const [colorKey, image] of neonColorImageMap.entries()) {
        if (lowerTitle.includes(colorKey)) return image;
      }
    }
    return nonColorGalleryImages[safeActiveIndex] ?? parsedNeonImages[0] ?? null;
  }, [neonColorImageMap, nonColorGalleryImages, parsedNeonImages, safeActiveIndex, simpleNeonSelectedColor, simpleNeonVariantTitle]);

  if (customizationType === "NONE" && productType === "NEON") {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 sm:p-4">
        <div className="mb-3 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
          <div className="aspect-[4/3]">
            {simpleNeonSelectedImage?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={simpleNeonSelectedImage.url} alt={simpleNeonSelectedImage.alt ?? productTitle} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-zinc-500">No image</div>
            )}
          </div>
        </div>
        {nonColorGalleryImages.length > 0 && (
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {nonColorGalleryImages.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setActiveIndex(index)}
                className={`aspect-square overflow-hidden rounded-lg border bg-zinc-100 transition ${
                  safeActiveIndex === index ? "border-sky-500 ring-2 ring-sky-200" : "border-zinc-200 hover:border-zinc-400"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={image.url} alt={image.alt ?? productTitle} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (customizationType === "NEON") {
    return (
      <div className="space-y-3">
        <div
          className="relative mb-4 aspect-[4/3] overflow-hidden rounded-xl border border-zinc-200 p-3 sm:p-5"
          style={{
            backgroundColor: "#0b0b0f",
            backgroundImage:
              "linear-gradient(rgba(5,6,10,0.72), rgba(5,6,10,0.72)), radial-gradient(circle at 20% 20%, rgba(255,255,255,0.06), transparent 35%), radial-gradient(circle at 80% 30%, rgba(255,255,255,0.05), transparent 30%), repeating-linear-gradient(0deg, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 2px, transparent 2px, transparent 22px), repeating-linear-gradient(90deg, rgba(255,255,255,0.02) 0px, rgba(255,255,255,0.02) 2px, transparent 2px, transparent 22px), url('https://res.cloudinary.com/dbpd51sj3/image/upload/v1/neon_background_etj700')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="absolute top-3 left-3 inline-flex items-center rounded-full border border-lime-500/50 bg-lime-500/20 px-2.5 py-1 text-[10px] font-semibold text-lime-200 sm:top-4 sm:left-4 sm:px-3 sm:text-xs">
            Neon Preview On
          </div>
          <div className="absolute top-3 right-3 rounded-md border border-zinc-700 bg-zinc-900/70 px-2.5 py-1.5 text-right text-xs font-semibold text-zinc-100 sm:top-4 sm:right-4 sm:px-3 sm:py-2 sm:text-sm">
            {neonUnitPrice === null ? "Price updating..." : formatMoney(neonUnitPrice, "CAD", "en-CA")}
          </div>

          <div className="absolute inset-0 flex items-center justify-center px-4 pt-3 sm:px-8 sm:-translate-y-4">
            <div className="relative">
              <div
                className={`${isCutToShape ? "px-1 py-1" : "border border-zinc-700/80 bg-black/25 px-4 py-4 sm:px-8 sm:py-6"} ${shapeClass}`}
                style={isCutToShape ? undefined : getNeonShapeStyle(neonState.backgroundShape)}
              >
              <p
                className="text-center break-words whitespace-pre-wrap"
                style={{
                  color: neonState.selectedNeonColor.hex,
                  fontFamily: neonState.selectedNeonFont.family,
                  fontSize: `clamp(28px, 10vw, ${neonFontMaxPx}px)`,
                  textShadow: `0 0 8px ${neonState.selectedNeonColor.glow}, 0 0 18px ${neonState.selectedNeonColor.glow}, 0 0 36px ${neonState.selectedNeonColor.glow}`,
                  overflow: "visible",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: getNeonConstraints(neonState.fontSize, neonState.selectedNeonConstraints).maxLines,
                }}
              >
                {clampNeonPreviewText(
                  neonState.neonText.trim() || "NEON",
                  neonState.fontSize,
                  neonState.selectedNeonConstraints,
                )}
              </p>
              </div>

              <div className="pointer-events-none absolute top-full left-1/2 mt-4 hidden w-[72%] -translate-x-1/2 sm:block">
                <div className="relative border-t border-zinc-300/70">
                  <span className="absolute -left-0.5 -top-1.5 h-3 border-l border-zinc-300/70" />
                  <span className="absolute -right-0.5 -top-1.5 h-3 border-r border-zinc-300/70" />
                </div>
                <p className="mt-1 text-center text-[11px] font-medium text-zinc-100">
                  {widthCm}cm / {dimensions.widthIn}in ({widthM}m)
                </p>
              </div>

              <div className="pointer-events-none absolute top-1/2 right-full mr-4 hidden -translate-y-1/2 sm:block">
                <div className="relative h-24 border-l border-zinc-300/70">
                  <span className="absolute -left-1.5 -top-0.5 w-3 border-t border-zinc-300/70" />
                  <span className="absolute -left-1.5 -bottom-0.5 w-3 border-b border-zinc-300/70" />
                </div>
                <p className="mt-1 text-center text-[11px] font-medium text-zinc-100">
                  {heightCm}cm / {dimensions.heightIn}in ({heightM}m)
                </p>
              </div>
            </div>
          </div>

          <div className="absolute right-3 bottom-3 hidden rounded-md border border-zinc-700 bg-zinc-900/70 px-3 py-2 text-right text-xs text-zinc-300 sm:block">
            <p>Font Style: {neonState.fontFamily}</p>
            <p>Neon Size: {selectedSizeLabel}</p>
            <p>Color: {neonState.fontColor}</p>
          </div>
          <div className="absolute right-3 bottom-3 rounded-md border border-zinc-700 bg-zinc-900/75 px-2 py-1 text-[10px] text-zinc-200 sm:hidden">
            {selectedSizeLabel} · {neonState.fontColor}
          </div>
        </div>
        <div className="grid gap-2 text-xs text-zinc-300 sm:hidden">
          <div className="rounded-md border border-zinc-700/70 bg-zinc-900/60 px-3 py-2">
            <p>Font Style: {neonState.fontFamily}</p>
            <p>Neon Size: {selectedSizeLabel}</p>
            <p>Color: {neonState.fontColor}</p>
          </div>
          <div className="rounded-md border border-zinc-700/70 bg-zinc-900/60 px-3 py-2">
            <p>
              Width: {widthCm}cm / {dimensions.widthIn}in ({widthM}m)
            </p>
            <p>
              Height: {heightCm}cm / {dimensions.heightIn}in ({heightM}m)
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 sm:p-4">
      <div className="mb-3 overflow-hidden rounded-xl border border-zinc-200 bg-zinc-100">
        <div className="aspect-[4/3]">
        {images[safeActiveIndex]?.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={images[safeActiveIndex].url} alt={images[safeActiveIndex].alt ?? productTitle} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-zinc-500">No image</div>
        )}
        </div>
      </div>
          {images.length > 1 && (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {images.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActiveIndex(index)}
              className={`aspect-square overflow-hidden rounded-lg border bg-zinc-100 transition ${
                safeActiveIndex === index ? "border-sky-500 ring-2 ring-sky-200" : "border-zinc-200 hover:border-zinc-400"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt={image.alt ?? productTitle} className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
