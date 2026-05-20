import type { Metadata } from "next";

export const revalidate = 3600; // Revalidate every hour for static content

export const metadata: Metadata = {
  title: "Sample Page",
  robots: { index: false, follow: false },
};

export default function SamplePage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Sample Page</h1>
      <p className="mt-3 text-zinc-700">
        This is a flexible content page you can use for promotions, service details, gifting campaigns,
        or seasonal landing pages.
      </p>

      <section className="mt-8 rounded-xl border border-zinc-200 p-6">
        <h2 className="text-xl font-semibold">Example Content Block</h2>
        <p className="mt-2 text-zinc-600">
          Replace this with your business-specific information, FAQs, campaign terms, and featured offers.
        </p>
      </section>
    </main>
  );
}
