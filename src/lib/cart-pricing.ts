import { calculateCouponDiscount } from "@/src/lib/coupons";

type CartLikeItem = {
  quantity: number;
  productId: string;
  customizationPayload?: Record<string, unknown> | null;
  product: {
    basePrice: number | string;
  };
  variant?: {
    price: number | string;
  } | null;
};

type CouponLike = {
  code: string;
  discountPercent: number;
  startsAt: Date | null;
  endsAt: Date | null;
  isActive: boolean;
  appliesToAll: boolean;
  products: Array<{ productId: string }>;
};

function toMoney(value: number) {
  return Number(Math.max(0, value).toFixed(2));
}

export function cartItemUnitPrice(item: CartLikeItem) {
  const customPrice = Number(item.customizationPayload?.calculatedUnitPrice);
  if (Number.isFinite(customPrice) && customPrice > 0) {
    return customPrice;
  }
  return Number(item.variant?.price ?? item.product.basePrice ?? 0);
}

export function calculateCartSummary(items: CartLikeItem[], coupon: CouponLike | null) {
  const subtotal = toMoney(
    items.reduce((sum, item) => sum + cartItemUnitPrice(item) * Math.max(1, Number(item.quantity) || 1), 0),
  );
  if (!coupon) {
    return {
      subtotal,
      discountAmount: 0,
      total: subtotal,
      appliedCoupon: null as null | {
        code: string;
        discountPercent: number;
        discountAmount: number;
      },
    };
  }

  const discountResult = calculateCouponDiscount(
    coupon,
    items.map((item) => ({
      productId: item.productId,
      lineTotal: toMoney(cartItemUnitPrice(item) * Math.max(1, Number(item.quantity) || 1)),
    })),
  );

  const discountAmount = toMoney(discountResult.discountAmount);
  return {
    subtotal,
    discountAmount,
    total: toMoney(subtotal - discountAmount),
    appliedCoupon: discountResult.isEligible
      ? {
          code: coupon.code,
          discountPercent: Number(coupon.discountPercent),
          discountAmount,
        }
      : null,
  };
}
