import { NextResponse } from "next/server";
import { auth } from "@/src/lib/auth";
import type { NextAuthRequest } from "next-auth";

const BOT_UA_PATTERNS = [
  /bot/i,
  /spider/i,
  /crawl/i,
  /wget/i,
  /curl/i,
  /python-requests/i,
  /httpclient/i,
  /headless/i,
  /phantomjs/i,
];

const rateMap = new Map<string, { count: number; reset: number }>();
const RATE_LIMIT = 120;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

function isLikelyBot(userAgent: string | null) {
  if (!userAgent) return true;
  return BOT_UA_PATTERNS.some((pattern) => pattern.test(userAgent));
}

function normalizeClientIp(request: NextAuthRequest) {
  const headerIp = request.headers.get("x-forwarded-for");
  if (headerIp) {
    return headerIp.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  return realIp ? realIp.trim() : "unknown";
}

export default auth((req: NextAuthRequest) => {
  const userAgent = req.headers.get("user-agent");

  if (isLikelyBot(userAgent)) {
    return new NextResponse(JSON.stringify({ error: "Access denied" }), {
      status: 403,
      headers: { "Content-Type": "application/json", "X-RateLimit-Reason": "bot-detected" },
    });
  }

  const ip = normalizeClientIp(req);
  const now = Date.now();
  const entry = rateMap.get(ip) ?? { count: 0, reset: now + RATE_LIMIT_WINDOW_MS };

  if (now > entry.reset) {
    entry.count = 0;
    entry.reset = now + RATE_LIMIT_WINDOW_MS;
  }

  entry.count += 1;
  rateMap.set(ip, entry);

  if (entry.count > RATE_LIMIT) {
    return new NextResponse(JSON.stringify({ error: "Rate limit exceeded" }), {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": "60",
        "X-RateLimit-Limit": String(RATE_LIMIT),
        "X-RateLimit-Remaining": "0",
      },
    });
  }

  const response = NextResponse.next();
  response.headers.set("X-RateLimit-Limit", String(RATE_LIMIT));
  response.headers.set("X-RateLimit-Remaining", String(Math.max(0, RATE_LIMIT - entry.count)));
  response.headers.set("X-RateLimit-Reset", String(Math.floor(entry.reset / 1000)));

  if (!req.auth?.user) {
    const loginUrl = new URL("/auth/login", req.nextUrl.origin);
    loginUrl.searchParams.set("next", `${req.nextUrl.pathname}${req.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }

  if (req.auth.user.role !== "ADMIN") {
    return NextResponse.redirect(new URL("/", req.nextUrl.origin));
  }

  return response;
});

export const config = {
  matcher: ["/admin/:path*"],
};
