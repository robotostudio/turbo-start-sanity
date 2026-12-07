import { describe, expect, it, vi } from "vitest";

import {
  internalPathOnly,
  isSafeHref,
  sanitizeHref,
  showBrokenLinkHint,
} from "./safe-href";

describe(isSafeHref, () => {
  it.each([
    "https://example.com",
    "http://example.com/path?q=1#frag",
    "mailto:hello@example.com",
    "tel:+441234567890",
    "/about",
    "/",
    "#section",
  ])("allows %s", (href) => {
    expect(isSafeHref(href)).toBe(true);
  });

  it.each([
    // oxlint-disable-next-line eslint/no-script-url -- test input: the guard must reject a javascript: URL
    "javascript:alert(1)",
    // oxlint-disable-next-line eslint/no-script-url -- test input: the guard must reject a mixed-case javascript: URL
    "JavaScript:alert(1)",
    "  javascript:alert(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "not a url",
  ])("rejects %s", (href) => {
    expect(isSafeHref(href.trim())).toBe(false);
  });
});

describe(sanitizeHref, () => {
  it("returns undefined for empty, null and undefined", () => {
    expect(sanitizeHref()).toBeUndefined();
    expect(sanitizeHref(null)).toBeUndefined();
    expect(sanitizeHref("")).toBeUndefined();
    expect(sanitizeHref("   ")).toBeUndefined();
  });

  it("trims and returns a safe href", () => {
    expect(sanitizeHref("  https://example.com  ")).toBe("https://example.com");
  });

  it("drops a javascript: url so the caller renders unlinked content", () => {
    // oxlint-disable-next-line eslint/no-script-url -- test input: the sanitizer must drop a javascript: URL
    expect(sanitizeHref("javascript:fetch('//evil')")).toBeUndefined();
  });

  it("drops a javascript: url that leans on leading whitespace to hide", () => {
    expect(sanitizeHref("\n javascript:alert(1)")).toBeUndefined();
  });

  // The rich-text GROQ fragment falls back to "#" for a link with no target:
  // a link that goes nowhere is no link.
  it("drops a bare # so the caller renders no dead link", () => {
    expect(sanitizeHref("#")).toBeUndefined();
    expect(sanitizeHref(" # ")).toBeUndefined();
    expect(sanitizeHref("#section")).toBe("#section");
  });
});

const BASE = "http://localhost:3000/api/disable-draft";

describe(internalPathOnly, () => {
  it.each([
    "/blog/hello",
    "/",
    "/blog?page=2#top",
    // Not off-origin, just similar-looking — the guard must not over-reject.
    "/vil.com",
    "/evil.com-review",
  ])("passes %j through", (path) => {
    expect(internalPathOnly(path, BASE)).toBe(path);
  });

  // The control characters arrive percent-encoded (`?slug=/%09/evil.com`) and
  // are decoded before the guard sees them; the browser then deletes them from
  // the Location header, leaving `//evil.com`.
  it.each([
    "https://evil.com",
    "//evil.com",
    String.raw`/\evil.com`,
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    "",
  ])("rejects %j", (path) => {
    expect(internalPathOnly(path, BASE)).toBe("/");
  });

  it("falls back to / for missing values and an unusable base", () => {
    expect(internalPathOnly(null, BASE)).toBe("/");
    expect(internalPathOnly(undefined, BASE)).toBe("/");
    expect(internalPathOnly("/ok", "not-a-url")).toBe("/");
  });
});

describe("sanitizeHref, relative forms the Studio accepts", () => {
  it("keeps a query-only link", () => {
    expect(sanitizeHref("?tab=pricing")).toBe("?tab=pricing");
  });

  it("drops a # that carries preview stega", () => {
    expect(sanitizeHref("#​‌​‌")).toBeUndefined();
  });
});

describe(showBrokenLinkHint, () => {
  it("logs each dropped link once, with its words", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {
      // Silenced: the test reads the calls, not the console.
    });

    showBrokenLinkHint("#", "Pricing once");
    showBrokenLinkHint("#", "Pricing once");

    expect(warn).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('Dropped "Pricing once": "#"'),
    );

    warn.mockRestore();
  });
});
