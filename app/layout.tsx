import type { Metadata, Viewport } from "next";
import { Carattere, Cookie, Geist, Geist_Mono, Mea_Culpa, Monsieur_La_Doulaise, Pacifico } from "next/font/google";
import Link from "next/link";
import Image from "next/image";
import { Facebook, Instagram, MapPin, Phone, Youtube } from "lucide-react";
import { auth } from "@/src/lib/auth";
import { prisma } from "@/src/lib/db/prisma";
import { SiteHeader } from "@/src/components/layout/site-header";
import { SITE_NAME, SITE_TAGLINE, getSiteUrl } from "@/src/lib/seo";
import whatsappIcon from "./whatsapp.png";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const neonCookie = Cookie({
  variable: "--font-neon-cookie",
  subsets: ["latin"],
  weight: "400",
});

const neonPacifico = Pacifico({
  variable: "--font-neon-pacifico",
  subsets: ["latin"],
  weight: "400",
});


const neonMonsieur = Monsieur_La_Doulaise({
  variable: "--font-neon-monsieur",
  subsets: ["latin"],
  weight: "400",
});

const neonMeaCulpa = Mea_Culpa({
  variable: "--font-neon-mea-culpa",
  subsets: ["latin"],
  weight: "400",
});

const neonCarattere = Carattere({
  variable: "--font-neon-carattere",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: `${SITE_NAME} | Custom Canvas Prints & Neon Signs`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_TAGLINE,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: "/",
    siteName: SITE_NAME,
    title: `${SITE_NAME} | Custom Canvas Prints & Neon Signs`,
    description: SITE_TAGLINE,
    images: [{ url: "https://res.cloudinary.com/dbpd51sj3/image/upload/v1/glowinkart-logo_eckzbh" }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${SITE_NAME} | Custom Canvas Prints & Neon Signs`,
    description: SITE_TAGLINE,
    images: ["https://res.cloudinary.com/dbpd51sj3/image/upload/v1/glowinkart-logo_eckzbh"],
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/favicon.ico",
  },
};

export const viewport: Viewport = {
  themeColor: "#09090d",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const user = session?.user
    ? {
        id: session.user.id,
        role: session.user.role,
        name: session.user.name ?? null,
      }
    : null;

  const headerCategories = await (async () => {
    try {
      return await prisma.category.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
          featuredImageUrl: true,
        },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      });
    } catch {
      const legacy = await prisma.category.findMany({
        select: {
          id: true,
          name: true,
          slug: true,
        },
        orderBy: { name: "asc" },
      });
      return legacy.map((item) => ({ ...item, featuredImageUrl: null }));
    }
  })();

  const whatsappDefaultMessage = encodeURIComponent(
    "Hi Glowinkart team, I want to place an order.",
  );
  const whatsappHref = `https://wa.me/12546535545?text=${whatsappDefaultMessage}`;

  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${neonCookie.variable} ${neonMonsieur.variable} ${neonMeaCulpa.variable} ${neonCarattere.variable} ${neonPacifico.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="page-shell min-h-full flex flex-col text-zinc-900">
        <SiteHeader user={user} categories={headerCategories} />

        {children}

        <div className="fixed right-4 bottom-4 z-[70] inline-flex items-center gap-1.5 sm:right-6 sm:bottom-6">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            aria-label="Order on WhatsApp"
            className="rounded-md border border-zinc-400 bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white shadow-[0_2px_6px_rgba(0,0,0,0.3)] transition hover:bg-zinc-800"
          >
            Order On
          </a>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noreferrer"
            aria-label="WhatsApp"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border-2 border-white/80 bg-[#57d163] text-white shadow-[0_8px_18px_rgba(0,0,0,0.35)] transition hover:brightness-110"
          >
            <Image src={whatsappIcon} alt="WhatsApp" width={22} height={22} className="h-[22px] w-[22px]" />
          </a>
        </div>

        <footer className="mt-auto border-t border-zinc-800 bg-transparent text-zinc-200">
          <div className="relative overflow-hidden border-b border-zinc-800/80 bg-gradient-to-r from-[#08080f] via-[#120a1b] to-[#090810]">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_28%,rgba(255,77,190,0.2),transparent_34%),radial-gradient(circle_at_88%_16%,rgba(88,90,255,0.12),transparent_30%)]" />
            <div className="site-container relative grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Image src="https://res.cloudinary.com/dbpd51sj3/image/upload/v1/glowinkart-logo_eckzbh" alt="GlowinKart" width={330} height={96} className="h-16 w-auto" />
                <p className="mt-4 max-w-sm text-base leading-relaxed text-zinc-300">
                  Custom canvas prints and neon signs designed for homes, studios, and businesses.
                </p>
                <div className="mt-4 space-y-2 text-sm text-zinc-300">
                  <p className="inline-flex items-start gap-2">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-pink)]" />
                    <span>123 Queen St W, Toronto, ON, Canada</span>
                  </p>
                  <p className="inline-flex items-center gap-2">
                    <Phone className="h-4 w-4 shrink-0 text-[var(--brand-pink)]" />
                    <a href="tel:+12546535545" className="transition hover:text-[var(--brand-pink)]">
                      +1-254-653-5545
                    </a>
                  </p>
                </div>
                <div className="mt-4 flex items-center gap-2.5">
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Instagram"
                    className="rounded-md border border-zinc-600 p-2 text-zinc-300 transition hover:border-[var(--brand-pink)] hover:text-[var(--brand-pink)]"
                  >
                    <Instagram className="h-4 w-4" />
                  </a>
                  <a
                    href="https://facebook.com"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Facebook"
                    className="rounded-md border border-zinc-600 p-2 text-zinc-300 transition hover:border-[var(--brand-pink)] hover:text-[var(--brand-pink)]"
                  >
                    <Facebook className="h-4 w-4" />
                  </a>
                  <a
                    href="https://youtube.com"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="YouTube"
                    className="rounded-md border border-zinc-600 p-2 text-zinc-300 transition hover:border-[var(--brand-pink)] hover:text-[var(--brand-pink)]"
                  >
                    <Youtube className="h-4 w-4" />
                  </a>
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold tracking-[0.16em] text-zinc-400 uppercase">Shop</p>
                <ul className="mt-4 space-y-2.5 text-[15px]">
                  <li>
                    <Link href="/products?type=CANVAS" className="transition hover:text-[var(--brand-pink)]">
                      Canvas Wall Art
                    </Link>
                  </li>
                  <li>
                    <Link href="/products?type=NEON" className="transition hover:text-[var(--brand-pink)]">
                      Neon Signs
                    </Link>
                  </li>
                  <li>
                    <Link href="/products?type=CUSTOM" className="transition hover:text-[var(--brand-pink)]">
                      Custom Design
                    </Link>
                  </li>
                  <li>
                    <Link href="/cart" className="transition hover:text-[var(--brand-pink)]">
                      Cart
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <p className="text-sm font-semibold tracking-[0.16em] text-zinc-400 uppercase">Company</p>
                <ul className="mt-4 space-y-2.5 text-[15px]">
                  <li>
                    <Link href="/about" className="transition hover:text-[var(--brand-pink)]">
                      About Us
                    </Link>
                  </li>
                  <li>
                    <Link href="/contact" className="transition hover:text-[var(--brand-pink)]">
                      Contact
                    </Link>
                  </li>
                  <li>
                    <Link href="/request-quote" className="transition hover:text-[var(--brand-pink)]">
                      Request a Quote
                    </Link>
                  </li>
                  <li>
                    <Link href="/reviews" className="transition hover:text-[var(--brand-pink)]">
                      Reviews
                    </Link>
                  </li>
                  <li>
                    <Link href="/blogs" className="transition hover:text-[var(--brand-pink)]">
                      Blog
                    </Link>
                  </li>
                  <li>
                    <Link href="/track" className="transition hover:text-[var(--brand-pink)]">
                      Track Order
                    </Link>
                  </li>
                  <li>
                    <Link href="/faqs" className="transition hover:text-[var(--brand-pink)]">
                      FAQs
                    </Link>
                  </li>
                </ul>
              </div>
              <div className="self-start rounded-xl border border-zinc-700/70 bg-zinc-900/45 p-4 shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
                <p className="text-sm font-semibold tracking-[0.16em] text-zinc-300 uppercase">Newsletter</p>
                <p className="mt-3 text-sm text-zinc-400">Get updates on new drops and custom offers.</p>
                <div className="mt-4 flex overflow-hidden rounded-lg border border-zinc-600/80">
                  <input
                    className="w-full bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-zinc-500"
                    placeholder="Your email"
                  />
                  <button type="button" className="bg-[var(--brand-yellow)] px-4 text-sm font-semibold text-white transition hover:brightness-110">
                    Join
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="bg-[#07070d] py-4">
            <div className="site-container text-sm text-zinc-500">(c) {new Date().getFullYear()} Glowinkart. All rights reserved.</div>
          </div>
        </footer>
      </body>
    </html>
  );
}
