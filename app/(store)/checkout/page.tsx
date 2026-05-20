import type { Metadata } from "next";
import { CheckoutClient } from "@/src/components/store/checkout-client";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Checkout</h1>
      <p className="mt-2 text-zinc-600">Confirm order and pay securely with Stripe.</p>
      <div className="mt-6">
        <CheckoutClient />
      </div>
    </main>
  );
}
