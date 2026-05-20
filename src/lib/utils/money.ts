export function asNumber(value: unknown): number {
  if (typeof value === "number") return value;
  if (typeof value === "bigint") return Number(value);
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  if (value && typeof value === "object") {
    const candidate = value as { toNumber?: () => number; toString?: () => string };
    if (typeof candidate.toNumber === "function") {
      const next = candidate.toNumber();
      if (Number.isFinite(next)) return next;
    }
    if (typeof candidate.toString === "function") {
      const parsed = Number(candidate.toString());
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return 0;
}

export function formatMoney(value: unknown, currency = "CAD", locale = "en-CA"): string {
  const amount = asNumber(value);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}
