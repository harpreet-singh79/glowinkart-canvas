"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronDown, Headset, LogOut, Mail, Menu, MessageCircle, PhoneCall, Search, ShoppingCart, User, X } from "lucide-react";

type HeaderUser = {
  id: string;
  role: "ADMIN" | "CUSTOMER";
  name?: string | null;
};

type SiteHeaderProps = {
  user: HeaderUser | null;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    featuredImageUrl: string | null;
  }>;
};

const mainNav = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/products?type=CANVAS", label: "Canvas Wall Art" },
  { href: "/products?type=NEON", label: "Neon Signs" },
  { href: "/products?type=CUSTOM", label: "Custom Design" },
  { href: "/track", label: "Track Order" },
  { href: "/reviews", label: "Reviews" },
  { href: "/faqs", label: "FAQs" }, 
];

export function SiteHeader({ user, categories }: SiteHeaderProps) {
  const [openMenu, setOpenMenu] = useState(false);
  const [openCategoriesMobile, setOpenCategoriesMobile] = useState(false);
  const [openSearch, setOpenSearch] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [openAccountMenu, setOpenAccountMenu] = useState(false);
  const canUseDOM = typeof document !== "undefined";
  const pathname = usePathname();
  const accountMenuDesktopRef = useRef<HTMLDivElement | null>(null);
  const accountMenuTabletRef = useRef<HTMLDivElement | null>(null);

  function isActiveLink(href: string) {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    await signOut({ callbackUrl: "/" });
  }

  useEffect(() => {
    function onDocumentClick(event: MouseEvent) {
      const target = event.target as Node;
      const insideTablet = accountMenuTabletRef.current?.contains(target) ?? false;
      const insideDesktop = accountMenuDesktopRef.current?.contains(target) ?? false;
      if (!insideTablet && !insideDesktop) {
        setOpenAccountMenu(false);
      }
    }
    document.addEventListener("mousedown", onDocumentClick);
    return () => document.removeEventListener("mousedown", onDocumentClick);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-950/90 backdrop-blur md:static">
      <div className="hidden border-b border-pink-400/50 bg-gradient-to-r from-[#7d0f58] via-[var(--brand-pink-strong)] to-[#7d0f58] text-zinc-100 md:block">
        <div className="w-full px-4 py-2 md:px-8 xl:px-12">
          <div className="mx-auto flex w-full items-center justify-between text-xs font-semibold tracking-wide">
          <div className="flex items-center gap-4">
            <span>PROUDLY CANADIAN</span>
            <span>WIDE SHIPPING</span>
          </div>
          <span className="font-bold tracking-wide text-white">SAME-DAY CUTOFF: 10:30 AM</span>
          <div className="flex items-center gap-4">
            <Link href="/contact" className="hover:underline">
              CONTACT US
            </Link>
            <Link href="/request-quote" className="hover:underline">
              REQUEST A QUOTE
            </Link>
          </div>
          </div>
        </div>
      </div>

      <div className="w-full border-b border-zinc-800/80 bg-gradient-to-r from-zinc-950 via-zinc-900/95 to-zinc-950 px-4 md:px-8 xl:px-12">
        <div className="flex h-16 items-center justify-between md:hidden">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setOpenMenu(true)}
            className="rounded-md p-2 text-sky-600"
          >
            <Menu className="h-6 w-6" />
          </button>

          <Link href="/" className="inline-flex items-center">
            <Image src="https://res.cloudinary.com/dbpd51sj3/image/upload/v1/glowinkart-logo_eckzbh" alt="GlowinKart" width={300} height={92} className="h-14 w-auto" priority />
          </Link>

          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Search"
              onClick={() => setOpenSearch((prev) => !prev)}
              className="rounded-md p-2"
            >
              <Search className="h-5 w-5" />
            </button>
            <Link href="/cart" aria-label="Cart" className="rounded-md p-2">
              <ShoppingCart className="h-5 w-5" />
            </Link>
            <Link href={user ? "/dashboard" : "/auth/login"} aria-label="Account" className="rounded-md p-2">
              <User className="h-5 w-5" />
            </Link>
          </div>
        </div>

        {openSearch && (
          <form action="/products" className="pb-3 md:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                name="q"
                placeholder="Search products..."
                className="w-full rounded-md border border-zinc-300 py-2 pr-3 pl-9 text-sm"
              />
            </div>
          </form>
        )}

        <div className="hidden py-3 md:block lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <Link href="/" className="inline-flex shrink-0 items-center">
              <Image src="https://res.cloudinary.com/dbpd51sj3/image/upload/v1/glowinkart-logo_eckzbh" alt="GlowinKart" width={340} height={100} className="h-16 w-auto" priority />
            </Link>
            <div className="flex items-center gap-2">
              <Link href="/cart" className="rounded-md border border-zinc-300 p-2" aria-label="Cart">
                <ShoppingCart className="h-5 w-5" />
              </Link>
              {!user ? (
                <Link href="/auth/login" className="rounded-md border border-zinc-300 p-2" aria-label="Log In">
                  <User className="h-5 w-5" />
                </Link>
              ) : (
                <div className="relative" ref={accountMenuTabletRef}>
                  <button
                    type="button"
                    onClick={() => setOpenAccountMenu((prev) => !prev)}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-300 px-2 py-2"
                    aria-haspopup="menu"
                    aria-expanded={openAccountMenu}
                  >
                    <User className="h-4 w-4" />
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  {openAccountMenu && (
                    <div className="absolute right-0 z-40 mt-2 w-44 rounded-md border border-zinc-700 bg-zinc-950 p-1 shadow-xl">
                      <Link href="/dashboard" onClick={() => setOpenAccountMenu(false)} className="flex items-center gap-2 rounded px-3 py-2 text-sm hover:bg-white/5">
                        <User className="h-4 w-4" /> My Account
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenAccountMenu(false);
                          void handleLogout();
                        }}
                        disabled={loggingOut}
                        className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-white/5 disabled:opacity-60"
                      >
                        <LogOut className="h-4 w-4" /> {loggingOut ? "Logging Out..." : "Log Out"}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <form action="/products" className="min-w-0 flex-1">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  name="q"
                  placeholder="Search products..."
                  className="w-full rounded-md border border-zinc-300 py-2.5 pr-3 pl-10 text-sm"
                />
              </div>
            </form>
            <a href="https://wa.me/12546535545" target="_blank" rel="noreferrer" className="brand-gradient-btn shrink-0 rounded-full px-4 py-2 text-sm font-medium">
              WHATSAPP
            </a>
            <a href="tel:+12546535545" className="shrink-0 rounded-md border border-zinc-300 px-3 py-2 text-sm font-medium text-sky-700">
              Call
            </a>
          </div>
        </div>

        <div className="hidden py-4 lg:flex lg:items-center lg:justify-between lg:gap-4">
          <div className="flex items-center gap-5">
            <Link href="/" className="inline-flex shrink-0 items-center">
              <Image src="https://res.cloudinary.com/dbpd51sj3/image/upload/v1/glowinkart-logo_eckzbh" alt="GlowinKart" width={420} height={124} className="h-20 w-auto" priority />
            </Link>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-sm font-medium xl:gap-3">
            <form action="/products" className="min-w-[240px] xl:min-w-[360px]">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  name="q"
                  placeholder="Product and something awesome..."
                  className="w-full rounded-md border border-zinc-300 py-3 pr-3 pl-10 text-sm"
                />
              </div>
            </form>
            <a href="https://wa.me/12546535545" target="_blank" rel="noreferrer" className="brand-gradient-btn rounded-full px-4 py-2">
              WHATSAPP
            </a>
            <a href="tel:+12546535545" className="inline-flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-2 text-sky-700">
              <PhoneCall className="h-4 w-4" />
              <span className="hidden xl:inline">+1-254-653-5545</span>
              <span className="xl:hidden">Call</span>
            </a>
            <Link
              href="/cart"
              className="inline-flex items-center rounded-md border border-zinc-300 p-2 transition hover:border-[var(--brand-pink)] hover:text-[var(--brand-pink)]"
              aria-label="Cart"
              title="Cart"
            >
              <ShoppingCart className="h-5 w-5" />
            </Link>
            {user ? (
              <div className="relative" ref={accountMenuDesktopRef}>
                <button
                  type="button"
                  onClick={() => setOpenAccountMenu((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-md border border-zinc-300 px-3 py-2 transition hover:border-[var(--brand-pink)] hover:text-[var(--brand-pink)]"
                  aria-haspopup="menu"
                  aria-expanded={openAccountMenu}
                >
                  <User className="h-5 w-5" />
                  <span className="hidden xl:inline"></span>
                  <ChevronDown className="h-4 w-4" />
                </button>
                {openAccountMenu && (
                  <div className="absolute right-0 z-40 mt-2 w-52 rounded-md border border-zinc-700 bg-zinc-950 p-1 shadow-xl">
                    <Link href="/dashboard" onClick={() => setOpenAccountMenu(false)} className="flex items-center gap-2 rounded px-3 py-2 text-sm hover:bg-white/5">
                      <User className="h-4 w-4" /> My Account
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenAccountMenu(false);
                        void handleLogout();
                      }}
                      disabled={loggingOut}
                      className="flex w-full items-center gap-2 rounded px-3 py-2 text-left text-sm hover:bg-white/5 disabled:opacity-60"
                    >
                      <LogOut className="h-4 w-4" /> {loggingOut ? "Logging Out..." : "Log Out"}
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="inline-flex items-center rounded-md border border-zinc-300 p-2 transition hover:border-[var(--brand-pink)] hover:text-[var(--brand-pink)]"
                  aria-label="Log In"
                  title="Log In"
                >
                  <User className="h-5 w-5" />
                </Link>
                <Link href="/auth/signup" className="brand-gradient-btn rounded-md px-3 py-2">
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="hidden border-t border-zinc-800 bg-gradient-to-r from-zinc-950 via-[#1a1020] to-zinc-950 md:block">
        <nav className="relative flex h-14 w-full items-center gap-2 overflow-visible px-4 text-sm font-medium md:px-8 lg:gap-3 lg:text-base xl:px-12">
          {mainNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`group relative px-3 py-2 whitespace-nowrap transition ${
                isActiveLink(item.href)
                  ? "text-[var(--brand-pink)]"
                  : "text-zinc-200 hover:text-[var(--brand-pink)]"
              }`}
            >
              {item.label}
              <span
                className={`pointer-events-none absolute right-2 bottom-1 left-2 h-[2px] origin-left bg-[var(--brand-pink)] transition-transform duration-300 ease-out ${
                  isActiveLink(item.href) ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                }`}
              />
            </Link>
          ))}

          <div className="group static">
            <button
              type="button"
              className="group relative inline-flex items-center gap-1 px-3 py-2 whitespace-nowrap text-zinc-200 transition hover:text-[var(--brand-pink)]"
            >
              Categories <ChevronDown className="h-4 w-4" />
              <span className="pointer-events-none absolute right-2 bottom-1 left-2 h-[2px] origin-left scale-x-0 bg-[var(--brand-pink)] transition-transform duration-300 ease-out group-hover:scale-x-100" />
            </button>
            <div className="invisible absolute inset-x-0 top-14 z-50 opacity-0 transition duration-200 group-hover:visible group-hover:opacity-100">
              <div className="mx-auto mt-2 grid w-[min(1320px,96vw)] grid-cols-1 gap-4 rounded-2xl border border-zinc-800 bg-[#050507] p-4 shadow-2xl lg:grid-cols-[minmax(0,1fr)_280px]">
                <div className="grid max-h-[420px] gap-1 overflow-y-auto pr-2 md:grid-cols-2 xl:grid-cols-3">
                  {categories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/products/category/${encodeURIComponent(category.slug)}`}
                      className="flex items-center gap-3 rounded-lg border border-transparent px-2 py-2 transition hover:border-zinc-700 hover:bg-zinc-900/70"
                    >
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded bg-zinc-800">
                        {category.featuredImageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={category.featuredImageUrl} alt={category.name} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-500">No image</div>
                        )}
                      </div>
                      <span className="text-sm font-semibold uppercase tracking-[0.02em] text-zinc-100">{category.name}</span>
                    </Link>
                  ))}
                </div>

                <aside className="sticky top-2 self-start rounded-xl border border-zinc-700/80 bg-zinc-900/80 p-4">
                  <p className="text-lg font-semibold text-zinc-100">Need Help Fast?</p>
                  <div className="mt-4 space-y-4 text-sm text-zinc-200">
                    <div>
                      <p className="font-semibold">Text us on WhatsApp:</p>
                      <a href="https://wa.me/12546535545" target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-2 underline">
                        <MessageCircle className="h-4 w-4" /> +1-254-653-5545
                      </a>
                    </div>
                    <div>
                      <p className="font-semibold">Customer Support:</p>
                      <a href="tel:+12546535545" className="mt-1 inline-flex items-center gap-2 underline">
                        <Headset className="h-4 w-4" /> +1-254-653-5545
                      </a>
                    </div>
                    <div>
                      <p className="font-semibold">Email Us:</p>
                      <a href="mailto:info@glowinkart.com" className="mt-1 inline-flex items-center gap-2 underline">
                        <Mail className="h-4 w-4" /> info@glowinkart.com
                      </a>
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </nav>
      </div>

      {canUseDOM &&
        openMenu &&
        createPortal(
          <div className="fixed inset-0 z-[60] md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-black/45"
            aria-label="Close menu backdrop"
            onClick={() => setOpenMenu(false)}
          />
          <aside className="relative h-dvh w-screen max-w-none overflow-y-auto bg-zinc-950 text-zinc-100 shadow-xl">
            <div className="flex items-center justify-between bg-zinc-800 px-4 py-4 text-white">
              <div>
                <p className="text-xs text-zinc-300">Welcome</p>
                <p className="font-semibold">{user ? user.name?.trim() || "Member" : "Guest Customer"}</p>
              </div>
              <button type="button" onClick={() => setOpenMenu(false)} className="rounded-md p-1 text-zinc-200">
                <X className="h-5 w-5" />
              </button>
            </div>

            <nav className="divide-y divide-zinc-800">
              {mainNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpenMenu(false)}
                  className={`group flex items-center justify-between px-4 py-4 text-lg transition ${
                    isActiveLink(item.href) ? "bg-[var(--brand-pink)]/10 text-[var(--brand-pink)]" : "hover:bg-white/5 hover:text-[var(--brand-pink)]"
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowRight className={`h-4 w-4 transition ${isActiveLink(item.href) ? "text-[var(--brand-pink)]" : "text-zinc-500 group-hover:translate-x-0.5"}`} />
                </Link>
              ))}
              <button
                type="button"
                onClick={() => setOpenCategoriesMobile((prev) => !prev)}
                className="flex w-full items-center justify-between px-4 py-4 text-left text-lg transition hover:bg-white/5 hover:text-[var(--brand-pink)]"
              >
                <span>Categories</span>
                <ChevronDown className={`h-4 w-4 transition ${openCategoriesMobile ? "rotate-180" : ""}`} />
              </button>
              {openCategoriesMobile && (
                <div className="space-y-2 border-t border-zinc-800 px-3 py-3">
                  <div className="max-h-56 space-y-1 overflow-y-auto">
                    {categories.map((category) => (
                      <Link
                        key={category.id}
                        href={`/products/category/${encodeURIComponent(category.slug)}`}
                        onClick={() => setOpenMenu(false)}
                        className="flex items-center gap-2 rounded-md px-2 py-2 text-sm hover:bg-white/5"
                      >
                        <div className="h-8 w-8 overflow-hidden rounded bg-zinc-800">
                          {category.featuredImageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={category.featuredImageUrl} alt={category.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-[9px] text-zinc-500">N/A</div>
                          )}
                        </div>
                        <span>{category.name}</span>
                      </Link>
                    ))}
                  </div>
                  <div className="rounded-lg border border-zinc-700 bg-zinc-900/70 p-3 text-sm">
                    <p className="font-semibold">Need Help Fast?</p>
                    <a href="https://wa.me/12546535545" target="_blank" rel="noreferrer" className="mt-2 block underline">
                      WhatsApp: +1-254-653-5545
                    </a>
                    <a href="tel:+12546535545" className="mt-1 block underline">
                      Call: +1-254-653-5545
                    </a>
                    <a href="mailto:info@glowinkart.com" className="mt-1 block underline">
                      info@glowinkart.com
                    </a>
                  </div>
                </div>
              )}
            </nav>

            <div className="space-y-3 border-t border-zinc-800 p-4 text-lg">
              <Link href="/contact" onClick={() => setOpenMenu(false)} className="flex items-center gap-2">
                <Mail className="h-4 w-4" /> Contact Us
              </Link>
              <Link href="/request-quote" onClick={() => setOpenMenu(false)} className="flex items-center gap-2">
                <Mail className="h-4 w-4" /> Request a Quote
              </Link>
              {!user ? (
                <Link href="/auth/login" onClick={() => setOpenMenu(false)} className="flex items-center gap-2">
                  <User className="h-4 w-4" /> Log In
                </Link>
              ) : (
                <>
                  <Link href="/dashboard" onClick={() => setOpenMenu(false)} className="flex items-center gap-2">
                    <User className="h-4 w-4" /> My Account
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    disabled={loggingOut}
                    className="flex items-center gap-2 disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" /> {loggingOut ? "Logging Out..." : "Log Out"}
                  </button>
                </>
              )}
            </div>
          </aside>
          </div>,
          document.body,
        )}
    </header>
  );
}
