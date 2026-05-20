"use client";

import { useState, useTransition } from "react";

type ProductReviewFormProps = {
  slug: string;
};

export function ProductReviewForm({ slug }: ProductReviewFormProps) {
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    startTransition(async () => {
      try {
        const res = await fetch(`/api/products/${slug}/reviews`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim() || "Customer",
            rating,
            comment: comment.trim(),
          }),
        });

        const body = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        if (!res.ok) throw new Error(body.error ?? "Failed to submit review.");

        setName("");
        setRating(5);
        setComment("");
        setMessage(body.message ?? "Review submitted.");
      } catch (submitError) {
        setError(submitError instanceof Error ? submitError.message : "Failed to submit review.");
      }
    });
  }

  return (
    <section className="rounded-xl border border-zinc-200 p-4">
      <h2 className="text-xl font-semibold">Write a Review</h2>
      <p className="mt-1 text-sm text-zinc-500">Your review is submitted for admin approval before showing publicly.</p>
      <form onSubmit={onSubmit} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Your Name</span>
            <input
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium">Rating</span>
            <select
              className="w-full rounded-md border border-zinc-300 px-3 py-2"
              value={rating}
              onChange={(e) => setRating(Math.min(5, Math.max(1, Number(e.target.value) || 5)))}
            >
              <option value={5}>5 - Excellent</option>
              <option value={4}>4 - Very Good</option>
              <option value={3}>3 - Good</option>
              <option value={2}>2 - Fair</option>
              <option value={1}>1 - Poor</option>
            </select>
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Review</span>
          <textarea
            rows={4}
            className="w-full rounded-md border border-zinc-300 px-3 py-2"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share your experience..."
          />
        </label>
        {error && <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {message && <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p>}
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-black px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Submitting..." : "Submit Review"}
        </button>
      </form>
    </section>
  );
}

