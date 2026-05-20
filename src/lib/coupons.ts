type CouponForEvaluation = {
  code: string;
  discountPercent: number;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
  appliesToAll: boolean;
  products: Array<{ productId: string }>;
};

type PricedItemForCoupon = {
  productId: string;
  lineTotal: number;
};

function toFixedMoney(value: number) {
  return Number(Math.max(0, value).toFixed(2));
}

export function normalizeCouponCode(value: string | null | undefined) {
  return (value ?? "").trim().toUpperCase();
}

export function isCouponActive(coupon: CouponForEvaluation, now = new Date()) {
  if (!coupon.isActive) return false;
  if (coupon.startsAt && now < coupon.startsAt) return false;
  if (coupon.endsAt && now > coupon.endsAt) return false;
  return true;
}

export function calculateCouponDiscount(
  coupon: CouponForEvaluation,
  items: PricedItemForCoupon[],
) {
  if (!isCouponActive(coupon)) {
    return { eligibleSubtotal: 0, discountAmount: 0, isEligible: false };
  }

  const productScope = new Set(coupon.products.map((entry) => entry.productId));
  const eligibleSubtotal = items.reduce((sum, item) => {
    if (coupon.appliesToAll) return sum + item.lineTotal;
    if (productScope.has(item.productId)) return sum + item.lineTotal;
    return sum;
  }, 0);

  const isEligible = eligibleSubtotal > 0;
  if (!isEligible) {
    return { eligibleSubtotal: 0, discountAmount: 0, isEligible: false };
  }

  const percent = Math.min(100, Math.max(0, Number(coupon.discountPercent) || 0));
  const discountAmount = toFixedMoney((eligibleSubtotal * percent) / 100);
  return {
    eligibleSubtotal: toFixedMoney(eligibleSubtotal),
    discountAmount,
    isEligible: discountAmount > 0,
  };
}

export function discountLabel(percent: number) {
  const safe = Math.min(100, Math.max(0, Number(percent) || 0));
  return `${safe}% OFF`;
}
