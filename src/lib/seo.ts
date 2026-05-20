import type { Metadata } from "next";

export const SITE_NAME = "Glowinkart";
export const SITE_TAGLINE = "Custom canvas prints and neon signs for homes, studios, and businesses.";

export function getSiteUrl() {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function absoluteUrl(path = "") {
  const base = getSiteUrl();
  if (!path) return base;
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

type BuildPageMetadataInput = {
  title: string;
  description?: string;
  path?: string;
  image?: string;
  keywords?: string[];
  noindex?: boolean;
};

export function buildPageMetadata(input: BuildPageMetadataInput): Metadata {
  const description = input.description || SITE_TAGLINE;
  const path = input.path || "/";
  const image = input.image || "https://res.cloudinary.com/dbpd51sj3/image/upload/v1/glowinkart-logo_eckzbh";
  const canonical = path.startsWith("/") ? path : `/${path}`;

  return {
    title: input.title,
    description,
    keywords: input.keywords,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: input.title,
      description,
      url: absoluteUrl(canonical),
      images: [{ url: image }],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description,
      images: [image],
    },
    robots: input.noindex
      ? {
          index: false,
          follow: false,
        }
      : {
          index: true,
          follow: true,
        },
  };
}
