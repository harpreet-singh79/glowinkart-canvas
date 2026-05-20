import { calculateCustomizationUnitPrice } from "@/src/lib/customization/pricing";
import { calculateCouponDiscount, normalizeCouponCode } from "@/src/lib/coupons";
import { prisma } from "@/src/lib/db/prisma";
import { stripe } from "@/src/lib/payments/stripe";

type CheckoutItemInput = {
  productId: string;
  variantId?: string;
  quantity: number;
  customizationPayload?: Record<string, unknown>;
  customDesignUrl?: string;
};

type CreateCheckoutInput = {
  items: CheckoutItemInput[];
  origin: string;
  successUrl?: string;
  cancelUrl?: string;
  cartId?: string;
  userId?: string;
  notes?: string;
  customerDetails?: {
    fullName?: string;
    email?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  shippingSameAsCustomer?: boolean;
  shippingDetails?: {
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  couponCode?: string;
};

function toCurrencyAmount(amount: number): number {
  return Math.round(amount * 100);
}

function createOrderNumber() {
  return `ORD-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function cleanText(value: string | undefined) {
  return (value ?? "").trim();
}

function toSafeSameOriginUrl(candidate: string | undefined, origin: string) {
  const value = cleanText(candidate);
  if (!value) return undefined;

  try {
    const parsed = new URL(value, origin);
    if (parsed.origin !== origin) return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function mergeOrderNotes(
  notes: string | undefined,
  customerDetails: {
    fullName: string;
    email: string;
    phone: string;
    line1: string;
    line2: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  },
  shippingDetails: {
    line1: string;
    line2: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  },
  shippingSameAsCustomer: boolean,
) {
  const customerNote = [
    `Customer Name: ${customerDetails.fullName}`,
    `Customer Email: ${customerDetails.email}`,
    `Customer Phone: ${customerDetails.phone}`,
    `Billing Address: ${[customerDetails.line1, customerDetails.line2].filter(Boolean).join(", ")}`,
    `Billing City/State: ${[customerDetails.city, customerDetails.state].filter(Boolean).join(", ")}`,
    `Billing Postal/Country: ${[customerDetails.postalCode, customerDetails.country].filter(Boolean).join(", ")}`,
    `Shipping Same As Billing: ${shippingSameAsCustomer ? "YES" : "NO"}`,
    `Shipping Address: ${[shippingDetails.line1, shippingDetails.line2].filter(Boolean).join(", ")}`,
    `Shipping City/State: ${[shippingDetails.city, shippingDetails.state].filter(Boolean).join(", ")}`,
    `Shipping Postal/Country: ${[shippingDetails.postalCode, shippingDetails.country].filter(Boolean).join(", ")}`,
  ].join("\n");

  return [notes?.trim(), customerNote].filter(Boolean).join("\n\n");
}

export async function createStripeCheckoutSession(input: CreateCheckoutInput) {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("items must contain at least one product.");
  }

  const productIds = [...new Set(input.items.map((item) => item.productId))];
  const variantIds = [...new Set(input.items.map((item) => item.variantId).filter(Boolean) as string[])];

  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    include: { variants: true },
  });

  if (products.length !== productIds.length) {
    throw new Error("Some products were not found.");
  }

  const productMap = new Map(products.map((product) => [product.id, product]));
  const variantMap = new Map(
    products.flatMap((product) => product.variants.map((variant) => [variant.id, variant] as const)),
  );

  for (const variantId of variantIds) {
    if (!variantMap.has(variantId)) {
      throw new Error(`Variant not found: ${variantId}`);
    }
  }

  const normalizedItems = input.items.map((item) => {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error(`Invalid quantity for product ${item.productId}`);
    }

    const product = productMap.get(item.productId);
    if (!product) {
      throw new Error(`Product not found: ${item.productId}`);
    }

    const variant = item.variantId ? variantMap.get(item.variantId) : undefined;
    if (item.variantId && !variant) {
      throw new Error(`Variant not found: ${item.variantId}`);
    }
    if (variant && variant.productId !== product.id) {
      throw new Error(`Variant does not belong to product: ${item.variantId}`);
    }

    const isCustomProduct = product.customizationType !== "NONE";
    const quantity = isCustomProduct ? 1 : item.quantity;
    if (isCustomProduct && item.quantity !== 1) {
      throw new Error(`Custom product quantity must be 1 for ${product.title}.`);
    }
    const unitPrice = isCustomProduct
      ? calculateCustomizationUnitPrice({
          basePrice: Number(product.basePrice),
          customizationType: product.customizationType,
          customizationConfig: product.customizationConfig,
          customizationPayload: item.customizationPayload ?? null,
        })
      : variant
        ? Number(variant.price)
        : Number(product.basePrice);
    const lineTotal = unitPrice * quantity;

    return {
      item,
      product,
      variant,
      quantity,
      unitPrice,
      lineTotal,
      stripeUnitAmount: toCurrencyAmount(unitPrice),
    };
  });

  const subtotal = normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const couponCode = normalizeCouponCode(input.couponCode);
  const coupon = couponCode
    ? await prisma.coupon.findUnique({
        where: { code: couponCode },
        include: { products: { select: { productId: true } } },
      })
    : null;
  const couponDiscount = coupon
    ? calculateCouponDiscount(
        coupon,
        normalizedItems.map((entry) => ({ productId: entry.product.id, lineTotal: entry.lineTotal })),
      )
    : null;
  const discountAmount = couponDiscount?.isEligible ? couponDiscount.discountAmount : 0;
  const payableTotal = Math.max(0, Number((subtotal - discountAmount).toFixed(2)));
  if (payableTotal <= 0) {
    throw new Error("Coupon discount cannot reduce order total to zero.");
  }
  const currency = (process.env.STORE_CURRENCY ?? "cad").toLowerCase();
  const successUrl =
    toSafeSameOriginUrl(input.successUrl, input.origin) ??
    `${input.origin}/checkout/success?order={CHECKOUT_SESSION_ID}`;
  const cancelUrl = toSafeSameOriginUrl(input.cancelUrl, input.origin) ?? `${input.origin}/checkout/cancel`;
  const customerDetails = {
    fullName: cleanText(input.customerDetails?.fullName),
    email: cleanText(input.customerDetails?.email),
    phone: cleanText(input.customerDetails?.phone),
    line1: cleanText(input.customerDetails?.line1),
    line2: cleanText(input.customerDetails?.line2),
    city: cleanText(input.customerDetails?.city),
    state: cleanText(input.customerDetails?.state),
    postalCode: cleanText(input.customerDetails?.postalCode),
    country: cleanText(input.customerDetails?.country || "Canada"),
  };
  const shippingSameAsCustomer = input.shippingSameAsCustomer !== false;
  const shippingDetails = {
    line1: shippingSameAsCustomer ? customerDetails.line1 : cleanText(input.shippingDetails?.line1),
    line2: shippingSameAsCustomer ? customerDetails.line2 : cleanText(input.shippingDetails?.line2),
    city: shippingSameAsCustomer ? customerDetails.city : cleanText(input.shippingDetails?.city),
    state: shippingSameAsCustomer ? customerDetails.state : cleanText(input.shippingDetails?.state),
    postalCode: shippingSameAsCustomer ? customerDetails.postalCode : cleanText(input.shippingDetails?.postalCode),
    country: shippingSameAsCustomer ? customerDetails.country : cleanText(input.shippingDetails?.country || "Canada"),
  };
  const hasRequiredCustomerDetails =
    customerDetails.fullName &&
    customerDetails.email &&
    customerDetails.phone &&
    customerDetails.line1 &&
    customerDetails.city &&
    customerDetails.state &&
    customerDetails.postalCode &&
    customerDetails.country;

  if (!hasRequiredCustomerDetails) {
    throw new Error("Missing required customer details.");
  }
  if (
    !shippingDetails.line1 ||
    !shippingDetails.city ||
    !shippingDetails.state ||
    !shippingDetails.postalCode ||
    !shippingDetails.country
  ) {
    throw new Error("Missing required shipping details.");
  }

  const savedBillingAddress =
    input.userId
      ? await prisma.address.create({
          data: {
            userId: input.userId,
            label: "Billing Address",
            fullName: customerDetails.fullName,
            phone: customerDetails.phone,
            line1: customerDetails.line1,
            line2: customerDetails.line2 || null,
            city: customerDetails.city,
            state: customerDetails.state,
            postalCode: customerDetails.postalCode,
            country: customerDetails.country,
            isDefault: false,
          },
          select: { id: true },
        })
      : null;

  const savedShippingAddress =
    input.userId
      ? await prisma.address.create({
          data: {
            userId: input.userId,
            label: "Shipping Address",
            fullName: customerDetails.fullName,
            phone: customerDetails.phone,
            line1: shippingDetails.line1,
            line2: shippingDetails.line2 || null,
            city: shippingDetails.city,
            state: shippingDetails.state,
            postalCode: shippingDetails.postalCode,
            country: shippingDetails.country,
            isDefault: false,
          },
          select: { id: true },
        })
      : null;

  const order = await prisma.order.create({
    data: {
      orderNumber: createOrderNumber(),
      userId: input.userId,
      shippingAddressId: savedShippingAddress?.id,
      billingAddressId: savedBillingAddress?.id,
      status: "PENDING",
      currency: currency.toUpperCase(),
      subtotal,
      shippingAmount: 0,
      taxAmount: 0,
      discountAmount,
      totalAmount: payableTotal,
      couponCode: couponDiscount?.isEligible ? coupon?.code : null,
      notes: mergeOrderNotes(input.notes, customerDetails, shippingDetails, shippingSameAsCustomer),
      items: {
        create: normalizedItems.map(({ item, product, variant, unitPrice, lineTotal, quantity }) => ({
          product: {
            connect: { id: product.id },
          },
          variant: variant
            ? {
                connect: { id: variant.id },
              }
            : undefined,
          productTitleSnapshot: product.title,
          skuSnapshot: variant?.sku,
          unitPrice,
          quantity,
          lineTotal,
          customizationPayload: (item.customizationPayload as never) ?? undefined,
          customDesignUrl: item.customDesignUrl,
        })),
      },
    },
  });

  const payment = await prisma.payment.create({
    data: {
      orderId: order.id,
      provider: "STRIPE",
      amount: payableTotal,
      currency: currency.toUpperCase(),
      status: "INITIATED",
    },
  });

  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    success_url: successUrl,
    cancel_url: cancelUrl,
    customer_email: customerDetails.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency,
          unit_amount: toCurrencyAmount(payableTotal),
          product_data: {
            name: `Order ${order.orderNumber}`,
            description: couponDiscount?.isEligible
              ? `Subtotal ${subtotal.toFixed(2)} - coupon ${coupon?.code} (${discountAmount.toFixed(2)})`
              : `Subtotal ${subtotal.toFixed(2)}`,
          },
        },
      },
    ],
    metadata: {
      orderId: order.id,
      paymentId: payment.id,
      ...(input.cartId ? { cartId: input.cartId } : {}),
    },
  });

  await prisma.payment.update({
    where: { id: payment.id },
    data: {
      providerOrderId: session.id,
      rawPayload: {
        checkoutSessionId: session.id,
        checkoutUrl: session.url,
        cartId: input.cartId ?? null,
      },
    },
  });

  return {
    orderId: order.id,
    paymentId: payment.id,
    sessionId: session.id,
    url: session.url,
  };
}
