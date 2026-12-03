import { readFileSync } from "node:fs";
import { SubscribeNewsletter } from "@workspace/sanity-blocks/subscribe-newsletter/index";
import { renderToStaticMarkup } from "react-dom/server";

import { SubscribeResult } from "./subscribe-newsletter-form";
import type { SubscribeState } from "./subscribe-state";

const subTitle = [
  {
    _type: "block",
    _key: "block-1",
    children: [{ _type: "span", text: "Product updates." }],
  },
];

const helperText = [
  {
    _type: "block",
    _key: "block-2",
    children: [{ _type: "span", text: "One email a month." }],
  },
];

async function noopAction(): Promise<SubscribeState> {
  return { status: "success" };
}

test("SubscribeNewsletter renders text sections", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter subTitle={subTitle} title="Subscribe" />
  );

  expect(html).toMatch(/Subscribe/);
  expect(html).toMatch(/Product updates/);
});

test("SubscribeNewsletter shows no form and no helper text without an action", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      subTitle={subTitle}
      title="Subscribe"
    />
  );

  expect(html).not.toContain("<form");
  expect(html).not.toContain('name="email"');
  expect(html).not.toMatch(/One email a month/);
});

test("SubscribeNewsletter renders the form and an empty live region with an action", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      action={noopAction}
      helperText={helperText}
      title="Subscribe"
    />
  );

  expect(html).toContain("<form");
  expect(html).toContain('name="email"');
  expect(html).toMatch(/One email a month/);
  expect(html).toMatch(
    /<p[^>]*aria-live="polite"[^>]*role="status"[^>]*><\/p>/
  );
  // One live region (the button has none), so a result is announced once.
  expect(html.match(/aria-live=/g)).toHaveLength(1);
  expect(html.match(/role="status"/g)).toHaveLength(1);
  // A server action form posts back to the page, never with a plain
  // `method="post"` the route cannot answer.
  expect(html).not.toContain('method="post"');
});

test.each([
  [{ status: "idle" }, ""],
  [{ status: "success" }, "Thanks, you&#x27;re subscribed."],
  [
    { status: "error", error: "invalid-email", email: "x" },
    "Enter a valid email address.",
  ],
  [
    { status: "error", error: "failed", email: "x@example.com" },
    "Something went wrong. Please try again.",
  ],
] satisfies [SubscribeState, string][])(
  "SubscribeResult announces %o inline",
  (state, message) => {
    const html = renderToStaticMarkup(
      <SubscribeResult id="result" state={state} />
    );

    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="status"');
    expect(html).toContain(`>${message}</p>`);
    expect(html.includes("text-destructive-foreground")).toBe(
      state.status === "error"
    );
  }
);

test("SubscribeResult reads Subscribing while pending, so a repeat is announced", () => {
  const html = renderToStaticMarkup(
    <SubscribeResult
      id="result"
      pending
      state={{ status: "error", error: "failed", email: "x@example.com" }}
    />
  );

  expect(html).toMatch(/<p[^>]*>Subscribing…<\/p>/);
  // A retry after a failed submit: still the error state, but pending.
  expect(html).not.toContain("text-destructive-foreground");
});

test("SubscribeNewsletter is a server component; only the form parts are client", () => {
  const read = (file: string) =>
    readFileSync(new URL(file, import.meta.url), "utf8");

  expect(read("./index.tsx")).not.toMatch(/^["']use client["']/);
  expect(read("./subscribe-newsletter-form.tsx")).toMatch(
    /^["']use client["']/
  );
  expect(read("./subscribe-newsletter-button.tsx")).toMatch(
    /^["']use client["']/
  );
});
