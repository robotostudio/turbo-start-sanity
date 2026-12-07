import { expect, test } from "./fixtures";

// A page, its Markdown twin (rewritten by the proxy) and an API route: every
// kind of response the site serves carries the headers, a 404 too. The API
// route takes POST only, so a GET is its 405.
const ROUTES = [
  { path: "/", status: 200 },
  { path: "/index.md", status: 200 },
  { path: "/api/revalidate-sync-tags", status: 405 },
  // Fixed, not random: Playwright matches a test by its title, which holds
  // the path.
  { path: "/no-such-page-security-headers", status: 404 },
];

test.describe("Security headers", { tag: "@smoke" }, () => {
  for (const { path, status } of ROUTES) {
    test(`${path} sends the security headers`, async ({ request }) => {
      const response = await request.get(path);

      expect(response.status()).toBe(status);

      const headers = response.headers();

      // Framing only: a full CSP would have to list every script source.
      const csp = headers["content-security-policy"] || "";

      expect(csp).toMatch(/^frame-ancestors 'self' [^;]+$/u);

      const sources = csp.split(" ").slice(1);

      // 'self', the Studio, and the Sanity Dashboard, which frames the Studio.
      expect(sources.length).toBeGreaterThanOrEqual(3);
      expect(sources).toContain("https://www.sanity.io");
      expect(sources).not.toContain("*");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe(
        "strict-origin-when-cross-origin",
      );
      expect(headers["permissions-policy"]).toBe(
        "camera=(), microphone=(), geolocation=()",
      );
      expect(headers["strict-transport-security"]).toMatch(/max-age=\d+/u);
    });
  }
});
