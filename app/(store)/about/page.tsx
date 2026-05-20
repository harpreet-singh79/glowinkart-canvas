import type { Metadata } from "next";
import { SITE_NAME } from "@/src/lib/seo";

export const revalidate = 3600; // Revalidate every hour for static content

export const metadata: Metadata = {
  title: `About ${SITE_NAME}`,
  description: "Learn about our custom canvas prints, neon signs, and production standards.",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold">About NeonCanvas</h1>
      <p className="mt-4 text-zinc-700">
        NeonCanvas is a Canadian custom print studio focused on high-quality canvas wall art and personalized neon signs.
        We blend creative customization, reliable production, and safe shipping to deliver products built for homes and businesses.
      </p>

      <section className="mt-8 grid gap-4 sm:grid-cols-3">
        <article className="rounded-xl border border-zinc-200 p-4">
          <h2 className="font-semibold">Our Mission</h2>
          <p className="mt-2 text-sm text-zinc-600">Make custom decor creation simple, fast, and premium quality.</p>
        </article>
        <article className="rounded-xl border border-zinc-200 p-4">
          <h2 className="font-semibold">Production</h2>
          <p className="mt-2 text-sm text-zinc-600">Every order is quality-checked before dispatch for color and finish consistency.</p>
        </article>
        <article className="rounded-xl border border-zinc-200 p-4">
          <h2 className="font-semibold">Support</h2>
          <p className="mt-2 text-sm text-zinc-600">Our team helps from design proofing to post-delivery support.</p>
        </article>
      </section>
    </main>
  );
}
