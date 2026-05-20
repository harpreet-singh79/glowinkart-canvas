import type { Metadata } from "next";
import { SITE_NAME } from "@/src/lib/seo";

export const revalidate = 3600; // Revalidate every hour for static content

export const metadata: Metadata = {
  title: `Contact ${SITE_NAME}`,
  description: "Get support, pricing help, or design guidance for canvas and neon orders.",
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Contact Us</h1>
      <p className="mt-2 text-zinc-600">Questions, support requests, or bulk order help. We are here for you.</p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_420px]">
        <section className="rounded-xl border border-zinc-200 p-4">
          <h2 className="font-semibold">Send a Message</h2>
          <form className="mt-4 space-y-3">
            <input className="w-full rounded-md border border-zinc-300 px-3 py-2" placeholder="Full Name" />
            <input type="email" className="w-full rounded-md border border-zinc-300 px-3 py-2" placeholder="Email" />
            <input className="w-full rounded-md border border-zinc-300 px-3 py-2" placeholder="Phone (optional)" />
            <textarea className="w-full rounded-md border border-zinc-300 px-3 py-2" rows={5} placeholder="Your message" />
            <button type="button" className="rounded-md bg-black px-4 py-2 text-sm font-medium text-white">
              Send Message
            </button>
          </form>
        </section>

        <aside className="space-y-3">
          <article className="rounded-xl border border-zinc-200 p-4">
            <p className="text-sm text-zinc-500">Call</p>
            <p className="mt-1 font-semibold">+1-254-653-5545</p>
          </article>
          <article className="rounded-xl border border-zinc-200 p-4">
            <p className="text-sm text-zinc-500">Email</p>
            <p className="mt-1 font-semibold">support@neoncanvas.ca</p>
          </article>
          <article className="rounded-xl border border-zinc-200 p-4">
            <p className="text-sm text-zinc-500">Hours</p>
            <p className="mt-1 font-semibold">Mon-Sat, 9:00 AM - 7:00 PM (EST)</p>
          </article>
        </aside>
      </div>
    </main>
  );
}
