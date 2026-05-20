import Link from "next/link";

export default function CheckoutCancelPage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-16 text-center">
      <h1 className="text-3xl font-semibold">Payment Canceled</h1>
      <p className="mt-3 text-zinc-600">
        No worries. Your cart is still available and you can complete payment when ready.
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/cart" className="rounded-md bg-black px-4 py-2 text-sm text-white">
          Back to Cart
        </Link>
        <Link href="/products" className="rounded-md border border-zinc-300 px-4 py-2 text-sm">
          Browse Products
        </Link>
      </div>
    </main>
  );
}

