import type { Metadata } from "next";
import { CartClient } from "@/src/components/store/cart-client";

export const metadata: Metadata = {
  title: "Cart",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Cart</h1>
      <p className="mt-2 text-zinc-600">Review, update quantities, and continue to checkout.</p>
      <div className="mt-6">
        <CartClient />
      </div>
    </main>
  );
}
