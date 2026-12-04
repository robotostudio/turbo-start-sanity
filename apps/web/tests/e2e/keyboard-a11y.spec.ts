import { expect, test } from "./fixtures";

test.describe("Smoke: keyboard access", { tag: "@smoke" }, () => {
  test("the first Tab lands on a skip link that targets <main>", async ({
    page,
  }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");

    const skipLink = page.getByRole("link", { name: "Skip to content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();

    const href = await skipLink.getAttribute("href");
    expect(href).toBe("#main");
    await expect(page.locator("main#main")).toHaveCount(1);
  });

  test("a focused footer link is scrolled into sight while the footer is pinned", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".footer-pinned")).toHaveCount(1);

    const link = page.locator(".footer-pinned a[href]").first();

    // The pinned footer sits under the page, so being in the viewport is not
    // enough: the link must be the topmost element at its own centre.
    // focus(), not Tab: a real Tab would walk every link on the page first.
    // It fires the same focusin, and runs on each poll so a focus that lands
    // before hydration is retried.
    await expect
      .poll(() =>
        link.evaluate((el) => {
          (el as HTMLElement).blur();
          (el as HTMLElement).focus();
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2
          );
          return hit !== null && el.contains(hit);
        })
      )
      .toBe(true);
  });
});
