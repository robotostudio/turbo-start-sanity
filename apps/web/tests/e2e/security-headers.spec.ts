import { expect, test } from "./fixtures";

// A page, its Markdown twin (rewritten by the proxy) and an API route: every
// kind of response the site serves carries the headers.
const PATHS = ["/", "/index.md", "/api/revalidate-sync-tags"];

test.describe("Security headers", { tag: "@smoke" }, () => {
  for (const path of PATHS) {
    test(`${path} sends the security headers`, async ({ request }) => {
      const headers = (await request.get(path)).headers();

      // Framing only: a full CSP would have to list every script source.
      expect(headers["content-security-policy"]).toMatch(
        /^frame-ancestors 'self'( [^;]+)?$/
      );
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe(
        "strict-origin-when-cross-origin"
      );
      expect(headers["permissions-policy"]).toBe(
        "camera=(), microphone=(), geolocation=()"
      );
      expect(headers["strict-transport-security"]).toMatch(/max-age=\d+/);
    });
  }
});
