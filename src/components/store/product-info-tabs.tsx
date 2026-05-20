"use client";

import { useMemo, useState } from "react";

type AdditionalDetail = {
  label: string;
  value: string;
};

type ProductReview = {
  name: string;
  rating: number;
  comment: string;
};

type ProductFaq = {
  question: string;
  answer: string;
};

type ProductInfoTabsProps = {
  additionalDetails: AdditionalDetail[];
  reviews: ProductReview[];
  faqs: ProductFaq[];
};

type TabKey = "details" | "reviews" | "faqs";

function Stars({ rating }: { rating: number }) {
  const safeRating = Math.min(5, Math.max(1, Math.trunc(rating)));
  return (
    <div className="text-sm text-amber-400" aria-label={`${safeRating} out of 5 stars`}>
      {"★".repeat(safeRating)}
      <span className="text-zinc-500">{"☆".repeat(5 - safeRating)}</span>
    </div>
  );
}

export function ProductInfoTabs({ additionalDetails, reviews, faqs }: ProductInfoTabsProps) {
  const tabs = useMemo(
    () => [
      { key: "details" as const, label: "Additional Details", count: additionalDetails.length },
      { key: "reviews" as const, label: "Reviews", count: reviews.length },
      { key: "faqs" as const, label: "FAQs", count: faqs.length },
    ],
    [additionalDetails.length, faqs.length, reviews.length],
  );
  const [activeTab, setActiveTab] = useState<TabKey>("details");

  return (
    <section className="rounded-xl border border-zinc-200 p-4">
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`rounded-md border px-3 py-2 text-sm font-medium ${
              activeTab === tab.key ? "border-black bg-black text-white" : "border-zinc-300 bg-white text-zinc-900"
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      <div className="mt-4">
        {activeTab === "details" && (
          <>
            {additionalDetails.length > 0 ? (
              <div className="grid gap-2 sm:grid-cols-2">
                {additionalDetails.map((item, index) => (
                  <div key={`${item.label}-${index}`} className="rounded-md border border-zinc-200 p-3">
                    <p className="text-xs uppercase tracking-wide text-zinc-500">{item.label}</p>
                    <p className="mt-1 text-sm text-zinc-800">{item.value}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500">No additional details yet.</p>
            )}
          </>
        )}

        {activeTab === "reviews" && (
          <>
            {reviews.length > 0 ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {reviews.map((review, index) => (
                  <article key={`${review.name}-${index}`} className="rounded-md border border-zinc-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-zinc-900">{review.name}</p>
                      <Stars rating={review.rating} />
                    </div>
                    <p className="mt-2 text-sm text-zinc-700">{review.comment}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500">No reviews yet.</p>
            )}
          </>
        )}

        {activeTab === "faqs" && (
          <>
            {faqs.length > 0 ? (
              <div className="grid gap-2 lg:grid-cols-2">
                {faqs.map((faq, index) => (
                  <details key={`${faq.question}-${index}`} className="rounded-md border border-zinc-200 p-3">
                    <summary className="cursor-pointer text-sm font-semibold text-zinc-900">{faq.question}</summary>
                    <p className="mt-2 text-sm text-zinc-700">{faq.answer}</p>
                  </details>
                ))}
              </div>
            ) : (
              <p className="text-sm text-zinc-500">No FAQs yet.</p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
