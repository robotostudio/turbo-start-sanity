import { readFileSync } from "node:fs";

import { capture } from "@workspace/sanity-blocks/internal/testing/capture";
import { SubscribeNewsletter } from "@workspace/sanity-blocks/subscribe-newsletter/index";
import { renderToStaticMarkup } from "react-dom/server";
import { test, expect } from "vitest";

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
  await Promise.resolve();

  return { status: "success" };
}

test("subscribeNewsletter renders text sections", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter subTitle={subTitle} title="Subscribe" />,
  );

  expect(html).toMatch(/Subscribe/u);
  expect(html).toMatch(/Product updates/u);
});

test("subscribeNewsletter shows a visitor no form, note or helper text without a provider", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "hidden" }}
      subTitle={subTitle}
      title="Subscribe"
    />,
  );

  expect(html).not.toContain("<form");
  expect(html).not.toContain('name="email"');
  expect(html).not.toMatch(/One email a month/u);
  expect(html).not.toContain("NEWSLETTER_SUBSCRIBE_URL");
});

test("subscribeNewsletter shows an editor the setup note and helper text without a provider", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "setup-note" }}
      title="Subscribe"
    />,
  );

  expect(html).toMatch(/Sign-up form hidden: set/u);
  expect(html).toContain("NEWSLETTER_SUBSCRIBE_URL");
  expect(html).toMatch(/One email a month/u);
  expect(html).not.toContain("<form");
  expect(html).not.toContain('name="email"');
});

test("subscribeNewsletter renders the form and an empty live region with an action", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "form", action: noopAction }}
      title="Subscribe"
    />,
  );

  expect(html).toContain("<form");
  expect(html).toContain('name="email"');
  expect(html).toMatch(/One email a month/u);
});

test("subscribeNewsletter's form has one empty live region and no plain post", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "form", action: noopAction }}
      title="Subscribe"
    />,
  );

  expect(html).toMatch(
    /<p[^>]*aria-live="polite"[^>]*role="status"[^>]*><\/p>/u,
  );
  // One live region (the button has none), so a result is announced once.
  expect(html.match(/aria-live=/gu)).toHaveLength(1);
  expect(html.match(/role="status"/gu)).toHaveLength(1);
  // A server action form posts back to the page, never with a plain
  // `method="post"` the route cannot answer.
  expect(html).not.toContain('method="post"');
});

test("subscribeNewsletter gives the email input a visible label and ties the helper text to it", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "form", action: noopAction }}
      title="Subscribe"
    />,
  );

  const input = capture(/<input[^>]*name="email"[^>]*>/u, html, 0);
  const inputId = capture(/ id="([^"]+)"/u, input);
  const describedBy = capture(/aria-describedby="([^"]+)"/u, input);

  const helperId = capture(
    /<div id="([^"]+)">(?:(?!<\/div>).)*One email a month/u,
    html,
  );

  expect(inputId).not.toBe("");
  expect(html).toContain(
    `<label class="text-sm leading-5 font-medium text-foreground" for="${inputId}">Email address</label>`,
  );
  expect(input).not.toContain("aria-label=");
  expect(helperId).not.toBe("");
  expect(describedBy.split(" ")).toContain(helperId);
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
  [
    { status: "error", error: "rate-limited", email: "x@example.com" },
    "Too many tries in a short time. Please wait a minute.",
  ],
] satisfies [SubscribeState, string][])(
  "subscribeResult announces %o inline",
  (state, message) => {
    const html = renderToStaticMarkup(
      <SubscribeResult id="result" state={state} />,
    );

    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="status"');
    expect(html).toContain(`>${message}</p>`);
    expect(html.includes("text-danger")).toBe(state.status === "error");
  },
);

test("subscribeResult reads Subscribing while pending, so a repeat is announced", () => {
  const html = renderToStaticMarkup(
    <SubscribeResult
      id="result"
      pending
      state={{ status: "error", error: "failed", email: "x@example.com" }}
    />,
  );

  expect(html).toMatch(/<p[^>]*>Subscribing…<\/p>/u);
  // A retry after a failed submit: still the error state, but pending.
  expect(html).not.toContain("text-danger");
});

test("subscribeNewsletter is a server component; only the form parts are client", () => {
  const read = (file: string) =>
    readFileSync(new URL(file, import.meta.url), "utf8");

  expect(read("./index.tsx")).not.toMatch(/^["']use client["']/u);
  expect(read("./subscribe-newsletter-form.tsx")).toMatch(
    /^["']use client["']/u,
  );
  expect(read("./subscribe-newsletter-button.tsx")).toMatch(
    /^["']use client["']/u,
  );
});
