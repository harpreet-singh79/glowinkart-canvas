import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Razorpay is disabled for this project. Use Stripe." }, { status: 410 });
}
