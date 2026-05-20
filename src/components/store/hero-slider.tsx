"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Sparkles, Truck } from "lucide-react";

type Slide = {
  id: string;
  title: string;
  subtitle: string;
  ctaHref: string;
  ctaLabel: string;
  imageUrl: string;
};

type Props = {
  slides: Slide[];
};

export function HeroSlider({ slides }: Props) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const interval = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(interval);
  }, [slides.length]);

  const activeSlide = slides[index] ?? slides[0];
  const safeSlides = useMemo(() => slides.filter(Boolean), [slides]);

  if (!activeSlide) return null;

  return (
    <section className="soft-card w-full max-w-full overflow-x-clip">
      <div className="grid min-w-0 gap-8 bg-[var(--brand-surface)] px-5 py-8 sm:px-6 lg:grid-cols-[360px_1fr] lg:items-start lg:px-8">
        <div className="lg:sticky lg:top-24">
          <div className="max-w-full min-w-0 rounded-3xl border border-white/10 bg-[radial-gradient(circle_at_20%_10%,rgba(255,143,214,0.35),transparent_55%),linear-gradient(160deg,rgba(255,77,190,0.28),rgba(17,16,24,0.98))] p-5 shadow-[0_18px_40px_rgba(0,0,0,0.35)] sm:p-6">
            <p className="text-[10px] uppercase tracking-[0.34em] text-zinc-300">Custom Printing Studio</p>
            <h1 className="mt-3 text-4xl leading-tight tracking-tight text-white md:text-[2.75rem]">
              {activeSlide.title}
            </h1>
            <p className="mt-3 text-sm text-zinc-300">{activeSlide.subtitle}</p>

            <div className="mt-6 hidden space-y-3 sm:block">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-200">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-pink)]/20 text-[var(--brand-pink)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <span>Studio-quality prints with vivid, long-lasting color.</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-200">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-pink)]/20 text-[var(--brand-pink)]">
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <span>Secure checkout and tracked production updates.</span>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-zinc-200">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--brand-pink)]/20 text-[var(--brand-pink)]">
                  <Truck className="h-4 w-4" />
                </span>
                <span>Fast, careful delivery across Canada.</span>
              </div>
            </div>

            <div className="mt-6 grid max-w-full grid-cols-2 gap-2 overflow-hidden sm:flex sm:items-center sm:gap-3">
              <Link
                href={activeSlide.ctaHref}
                className="inline-flex min-w-0 w-full items-center justify-center gap-2 truncate whitespace-nowrap rounded-full bg-black px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white sm:px-5 sm:text-xs sm:tracking-wide"
              >
                {activeSlide.ctaLabel}
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                href="/request-quote"
                className="inline-flex min-w-0 w-full items-center justify-center truncate whitespace-nowrap rounded-full border border-white/30 px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition hover:border-[var(--brand-pink)] sm:px-5 sm:text-xs sm:tracking-wide"
              >
                Request a Quote
              </Link>
            </div>
          </div>
        </div>

        <div className="relative min-w-0 overflow-hidden">
          <div className="relative min-h-[360px] overflow-hidden rounded-[32px] bg-transparent sm:min-h-[420px] lg:min-h-[520px]">
            {safeSlides.map((slide, slideIndex) => {
              const isActive = slideIndex === index;
              return (
                <div
                  key={slide.id}
                  className={`absolute inset-0 transition duration-700 ${
                    isActive ? "opacity-100" : "opacity-0"
                  }`}
                  aria-hidden={!isActive}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.imageUrl}
                    alt={slide.title}
                    className={`h-full w-full object-cover transition duration-[1200ms] ${
                      isActive ? "scale-100" : "scale-105"
                    }`}
                  />
                </div>
              );
            })}
            <div className="absolute bottom-5 left-5 flex items-center gap-3 rounded-full border border-white/20 bg-black/30 px-4 py-2 text-xs text-white backdrop-blur">
              <span className="font-semibold">{activeSlide.title}</span>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <p className="text-xs uppercase tracking-[0.2em] text-zinc-400">
              Slide {index + 1} / {safeSlides.length}
            </p>
            <div className="flex gap-2">
              {safeSlides.map((slide, dotIndex) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setIndex(dotIndex)}
                  aria-label={`Show slide ${dotIndex + 1}`}
                  className={`h-2.5 w-9 rounded-full border transition ${
                    dotIndex === index
                      ? "border-[var(--brand-pink)] bg-[var(--brand-pink)]"
                      : "border-white/20 bg-white/10 hover:bg-white/20"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
