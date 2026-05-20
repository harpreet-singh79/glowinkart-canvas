"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type CategoryOption = {
  id: string;
  name: string;
  slug: string;
};

type Props = {
  typeOptions: Array<{
    value: "CANVAS" | "NEON" | "CUSTOM";
    label: string;
  }>;
  categoriesByType: {
    CANVAS: CategoryOption[];
    NEON: CategoryOption[];
    CUSTOM: CategoryOption[];
  };
  initialType: "CANVAS" | "NEON" | "CUSTOM";
  initialCategory: string;
};

export function ProductFilters({
  typeOptions,
  categoriesByType,
  initialType,
  initialCategory,
}: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [type, setType] = useState<"CANVAS" | "NEON" | "CUSTOM">(initialType);
  const [category, setCategory] = useState(initialCategory);

  const visibleCategories = useMemo(() => categoriesByType[type] ?? [], [categoriesByType, type]);

  function apply(nextType: "CANVAS" | "NEON" | "CUSTOM", nextCategory: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("custom");
    params.set("type", nextType);

    if (nextType === "CUSTOM") {
      params.set("custom", "true");
    }

    if (nextCategory) {
      params.set("category", nextCategory);
    } else {
      params.delete("category");
    }

    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="grid w-full gap-2 text-sm sm:w-auto sm:grid-cols-2">
      <select
        value={type}
        className="rounded border border-zinc-300 bg-transparent px-3 py-2"
        onChange={(e) => {
          const nextType = e.target.value as "CANVAS" | "NEON" | "CUSTOM";
          setType(nextType);
          setCategory("");
          apply(nextType, "");
        }}
      >
        {typeOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <select
        value={category}
        className="rounded border border-zinc-300 bg-transparent px-3 py-2"
        onChange={(e) => {
          const nextCategory = e.target.value;
          setCategory(nextCategory);
          apply(type, nextCategory);
        }}
      >
        <option value="">All Categories</option>
        {visibleCategories.map((cat) => (
          <option key={cat.id} value={cat.slug}>
            {cat.name}
          </option>
        ))}
      </select>
    </div>
  );
}

