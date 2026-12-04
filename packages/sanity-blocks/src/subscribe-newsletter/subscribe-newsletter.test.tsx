import { readFileSync } from "node:fs";
import { SubscribeNewsletter } from "@workspace/sanity-blocks/subscribe-newsletter/index";
import { renderToStaticMarkup } from "react-dom/server";

import { SubscribeNewsletterButton } from "./subscribe-newsletter-button";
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

test("SubscribeNewsletter shows a visitor no form, note or helper text without a provider", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "hidden" }}
      subTitle={subTitle}
      title="Subscribe"
    />
  );

  expect(html).not.toContain("<form");
  expect(html).not.toContain('name="email"');
  expect(html).not.toMatch(/One email a month/);
  expect(html).not.toContain("NEWSLETTER_SUBSCRIBE_URL");
});

test("SubscribeNewsletter shows an editor the setup note and helper text without a provider", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "setup-note" }}
      title="Subscribe"
    />
  );

  expect(html).toMatch(/Sign-up form hidden: set/);
  expect(html).toContain("NEWSLETTER_SUBSCRIBE_URL");
  expect(html).toMatch(/One email a month/);
  expect(html).not.toContain("<form");
  expect(html).not.toContain('name="email"');
});

test("SubscribeNewsletter renders the form and an empty live region with an action", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "form", action: noopAction }}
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

test("SubscribeNewsletter gives the email input a visible label and ties the helper text to it", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      helperText={helperText}
      signup={{ status: "form", action: noopAction }}
      title="Subscribe"
    />
  );
  const input = html.match(/<input[^>]*name="email"[^>]*>/)?.[0] ?? "";
  const inputId = input.match(/ id="([^"]+)"/)?.[1];
  const describedBy = input.match(/aria-describedby="([^"]+)"/)?.[1] ?? "";
  const helperId = html.match(
    /<div id="([^"]+)">(?:(?!<\/div>).)*One email a month/
  )?.[1];

  expect(inputId).toBeTruthy();
  expect(html).toContain(
    `<label class="font-medium text-foreground text-sm leading-5" for="${inputId}">Email address</label>`
  );
  expect(input).not.toContain("aria-label=");
  expect(helperId).toBeTruthy();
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
  "SubscribeResult announces %o inline",
  (state, message) => {
    const html = renderToStaticMarkup(
      <SubscribeResult id="result" state={state} />
    );

    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('role="status"');
    expect(html).toContain(`>${message}</p>`);
    expect(html.includes("text-danger")).toBe(state.status === "error");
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
  expect(html).not.toContain("text-danger");
});

test("SubscribeNewsletterButton stays focusable while pending, and ignores clicks", () => {
  // A disabled button loses focus in the browser, which drops a keyboard
  // user back to <body>; aria-disabled keeps it focused.
  const html = renderToStaticMarkup(<SubscribeNewsletterButton pending />);
  expect(html).not.toMatch(/\sdisabled(=|\s|>)/);
  expect(html).toContain('aria-disabled="true"');

  const preventDefault = vi.fn();
  SubscribeNewsletterButton({ pending: true }).props.onClick({
    preventDefault,
  });
  expect(preventDefault).toHaveBeenCalledOnce();
});

test("SubscribeNewsletterButton submits when not pending", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletterButton pending={false} />
  );
  expect(html).not.toContain(" aria-disabled=");

  const preventDefault = vi.fn();
  SubscribeNewsletterButton({ pending: false }).props.onClick({
    preventDefault,
  });
  expect(preventDefault).not.toHaveBeenCalled();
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
