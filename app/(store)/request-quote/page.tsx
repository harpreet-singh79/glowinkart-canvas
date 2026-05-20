import type { Metadata } from "next";
import { SITE_NAME } from "@/src/lib/seo";

export const revalidate = 3600; // Revalidate every hour for static content

export const metadata: Metadata = {
  title: `Request a Quote | ${SITE_NAME}`,
  description: "Request pricing for bulk, business signage, events, or custom print projects.",
  alternates: {
    canonical: "/request-quote",
  },
};

export default function RequestQuotePage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Request a Quote</h1>
      <p className="mt-2 text-zinc-600">For bulk, business signage, events, or custom large-format projects.</p>

      <form className="mt-8 space-y-4 rounded-xl border border-zinc-200 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <input className="rounded-md border border-zinc-300 px-3 py-2" placeholder="Full Name" />
          <input type="email" className="rounded-md border border-zinc-300 px-3 py-2" placeholder="Email" />
          <input className="rounded-md border border-zinc-300 px-3 py-2" placeholder="Phone" />
          <input className="rounded-md border border-zinc-300 px-3 py-2" placeholder="Company (optional)" />
        </div>
        <textarea
          className="w-full rounded-md border border-zinc-300 px-3 py-2"
          rows={6}
          placeholder="Project details: product type, sizes, quantity, timeline, and installation location."
        />
        <button type="button" className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white">
          Submit Quote Request
        </button>
      </form>
    </main>
  );
}
