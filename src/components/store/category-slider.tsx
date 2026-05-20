import Link from "next/link";

type CategoryItem = {
  id: string;
  name: string;
  slug: string;
  featuredImageUrl: string | null;
};

type Props = {
  categories: CategoryItem[];
};

export function CategorySlider({ categories }: Props) {
  if (!categories.length) return null;

  return (
    <section className="rounded-2xl border border-zinc-800 bg-[var(--brand-surface)] px-4 py-5 sm:px-6">
      <div className="category-slider-scrollbar flex gap-5 overflow-x-auto pb-2">
        {categories.map((category) => (
          <Link
            key={category.id}
            href={`/products/category/${encodeURIComponent(category.slug)}`}
            className="group flex min-w-[88px] flex-col items-center"
          >
            <div className="h-[84px] w-[84px] overflow-hidden rounded-full border-2 border-zinc-700 transition group-hover:border-[var(--brand-yellow)]">
              {category.featuredImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={category.featuredImageUrl} alt={category.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-zinc-900 text-[10px] text-zinc-500">No image</div>
              )}
            </div>
            <p className="mt-2 text-center text-sm font-semibold text-zinc-100 transition group-hover:text-[var(--brand-yellow)]">
              {category.name}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
