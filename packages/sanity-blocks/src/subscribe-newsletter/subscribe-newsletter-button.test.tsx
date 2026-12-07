// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

import { SubscribeNewsletterButton } from "./subscribe-newsletter-button";

/** Renders the button in the DOM, clicks it, and says if the click was cancelled. */
async function clickPrevented(pending: boolean): Promise<boolean> {
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");

  document.body.append(container);
  const root = createRoot(container);

  await act(async () => {
    root.render(<SubscribeNewsletterButton pending={pending} />);
    await Promise.resolve();
  });

  const click = new MouseEvent("click", { bubbles: true, cancelable: true });

  container.querySelector("button")?.dispatchEvent(click);

  await act(async () => {
    root.unmount();
    await Promise.resolve();
  });
  container.remove();

  return click.defaultPrevented;
}

test("subscribeNewsletterButton stays focusable while pending, and ignores clicks", async () => {
  // A disabled button loses focus in the browser, which drops a keyboard
  // user back to <body>; aria-disabled keeps it focused.
  const html = renderToStaticMarkup(<SubscribeNewsletterButton pending />);

  expect(html).not.toMatch(/\sdisabled(=|\s|>)/u);
  expect(html).toContain('aria-disabled="true"');
  await expect(clickPrevented(true)).resolves.toBe(true);
});

test("subscribeNewsletterButton submits when not pending", async () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletterButton pending={false} />,
  );

  expect(html).not.toContain(" aria-disabled=");
  await expect(clickPrevented(false)).resolves.toBe(false);
});
