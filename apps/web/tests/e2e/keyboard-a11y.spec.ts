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

    expect(href).toBe("#main_content");
    await expect(page.locator("main#main_content")).toHaveCount(1);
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
      .poll(async () =>
        link.evaluate((el: HTMLElement) => {
          el.blur();
          el.focus();
          const box = el.getBoundingClientRect();

          const hit = document.elementFromPoint(
            box.left + box.width / 2,
            box.top + box.height / 2,
          );

          return Boolean(hit) && el.contains(hit);
        }),
      )
      .toBe(true);
  });

  test("a mouse click on the pinned footer does not jump the page", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator(".footer-pinned")).toHaveCount(1);

    const toggle = page
      .locator(".footer-pinned")
      .getByRole("button", { name: "Switch to Dark theme" });

    // Hydrated: the toggle marks the active theme only once mounted.
    await expect(
      page.locator(".footer-pinned button[aria-pressed='true']"),
    ).toHaveCount(1);

    // At the very top the page covers the whole footer, so no click reaches
    // it. Scroll to the highest point where the toggle still shows: the page
    // then covers the footer above it, and a jump to the end would move it.
    const footerTop = await page
      .locator(".footer-pinned")
      .evaluate((el) => el.getBoundingClientRect().top);

    const toggleTop = await toggle.evaluate(
      (el) => el.getBoundingClientRect().top,
    );

    const y = await page.evaluate(
      (cover) => {
        const root = document.documentElement;
        window.scrollTo({
          top: root.scrollHeight - root.clientHeight - cover,
          behavior: "instant",
        });

        return window.scrollY;
      },
      Math.floor(toggleTop - footerTop) - 8,
    );

    expect(y).toBeGreaterThan(0);

    const box = await toggle.boundingBox();

    if (!box) {
      throw new Error("theme toggle has no box");
    }

    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    await expect(page.locator("html")).toHaveClass(/dark/u);
    expect(await page.evaluate(() => window.scrollY)).toBe(y);
  });
});
