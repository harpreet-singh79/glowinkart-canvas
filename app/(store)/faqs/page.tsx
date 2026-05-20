import type { Metadata } from "next";
import { SITE_NAME } from "@/src/lib/seo";

export const revalidate = 3600; // Revalidate every hour for static content

export const metadata: Metadata = {
  title: `FAQs | ${SITE_NAME}`,
  description: "Answers to common questions about ordering custom canvas prints and neon signs.",
  alternates: {
    canonical: "/faqs",
  },
};

type FaqItem = {
  question: string;
  answer: string;
};

type FaqSection = {
  title: string;
  items: FaqItem[];
};

const FAQ_SECTIONS: FaqSection[] = [
  {
    title: "Order & Shipping",
    items: [
      {
        question: "How long does production take?",
        answer: "Most canvas and neon orders are produced in 3-5 business days before dispatch.",
      },
      {
        question: "How long does shipping take?",
        answer: "Shipping usually takes 2-7 business days depending on your location.",
      },
      {
        question: "Do you provide order tracking?",
        answer: "Yes, tracking details are shared by email once your order ships.",
      },
    ],
  },
  {
    title: "Payment Options",
    items: [
      {
        question: "Which payment methods are accepted?",
        answer: "We accept major debit/credit cards through secure Stripe checkout.",
      },
      {
        question: "Is online payment secure?",
        answer: "Yes. Payments are processed over encrypted channels with PCI-compliant providers.",
      },
      {
        question: "Can I pay later?",
        answer: "At the moment, full payment is required at checkout to start production.",
      },
    ],
  },
  {
    title: "Cancellation & Returns",
    items: [
      {
        question: "Can I cancel my order?",
        answer: "You can request cancellation before production starts. Customized orders may not be cancellable once in production.",
      },
      {
        question: "Do you accept returns?",
        answer: "Returns are accepted for damaged or incorrect items. Custom-made items are generally non-returnable unless defective.",
      },
      {
        question: "How do I request a replacement?",
        answer: "Contact support with order number and photos within 48 hours of delivery.",
      },
    ],
  },
  {
    title: "Product & Installation",
    items: [
      {
        question: "Are neon signs suitable for outdoor use?",
        answer: "Only selected models are outdoor-ready. Check product details or ask support before ordering.",
      },
      {
        question: "Do you provide installation support?",
        answer: "Yes. Basic mounting and wiring guidance is included with every neon order.",
      },
      {
        question: "Can I request custom size, color, or font?",
        answer: "Yes, both canvas and neon products support customization from the product page.",
      },
    ],
  },
];

export default function FaqsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-12">
      <h1 className="text-3xl font-semibold">Frequently Asked Questions</h1>
      <p className="mt-2 text-zinc-500">Find quick answers about shipping, payments, policies, and product setup.</p>

      <div className="mt-8 space-y-6">
        {FAQ_SECTIONS.map((section) => (
          <section key={section.title} className="rounded-xl border border-zinc-200 p-4">
            <h2 className="text-xl font-semibold">{section.title}</h2>
            <div className="mt-4 grid gap-3 lg:grid-cols-2">
              {section.items.map((item, index) => (
                <details key={`${section.title}-${index}`} className="rounded-md border border-zinc-200 p-3">
                  <summary className="cursor-pointer text-sm font-semibold">{item.question}</summary>
                  <p className="mt-2 text-sm text-zinc-700">{item.answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
