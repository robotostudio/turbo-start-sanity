const REQUESTS_PER_MINUTE = 5;

const WINDOW_MS = 60_000;

// One limiter per endpoint, so a visitor's questions and sign-ups never share
// a budget. Per server instance only; use a Vercel Firewall rule for a global
// limit.
export function createRateLimiter() {
  const recentRequests = new Map<string, number[]>();

  return function isRateLimited(key: string): boolean {
    const now = Date.now();

    for (const [seen, times] of recentRequests) {
      if (now - (times.at(-1) ?? 0) >= WINDOW_MS) {
        recentRequests.delete(seen);
      }
    }

    const recent = (recentRequests.get(key) ?? []).filter(
      (time) => now - time < WINDOW_MS,
    );

    const limited = recent.length >= REQUESTS_PER_MINUTE;

    if (!limited) {
      recent.push(now);
    }

    recentRequests.set(key, recent);

    return limited;
  };
}

// The last x-forwarded-for entry is the one the platform's proxy appended, so
// a client cannot spoof it by sending its own header.
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || "local";
}
