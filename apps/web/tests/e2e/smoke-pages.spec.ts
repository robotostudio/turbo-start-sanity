import { expect, test } from "./fixtures";

test.describe("Smoke: static routes", { tag: "@smoke" }, () => {
  test("home page loads", async ({ page }) => {
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();
  });

  test("blog index loads", async ({ page }) => {
    const response = await page.goto("/blog");

    expect(response?.status()).toBe(200);
    await expect(page.locator("body")).not.toBeEmpty();
  });

  for (const query of ["page=999", "page=abc"]) {
    test(`blog index 404s on ?${query}`, async ({ page }) => {
      const response = await page.goto(`/blog?${query}`);

      expect(response?.status()).toBe(404);
    });
  }

  test("an unknown URL 404s", async ({ request }) => {
    const response = await request.get(
      `/this-page-does-not-exist-${crypto.randomUUID()}`,
    );

    expect(response.status()).toBe(404);
  });
});

test.describe("Smoke: Markdown twins", { tag: "@smoke" }, () => {
  for (const path of ["/index.md", "/blog.md"]) {
    test(`${path} serves Markdown`, async ({ request }) => {
      const response = await request.get(path);

      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toContain("text/markdown");

      const body = await response.text();

      expect(body.trim()).not.toBe("");
    });
  }

  test("Accept: text/markdown on / serves Markdown and varies on Accept", async ({
    request,
  }) => {
    const response = await request.get("/", {
      headers: { Accept: "text/markdown" },
    });

    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/markdown");
    expect(response.headers().vary?.toLowerCase()).toContain("accept");

    const body = await response.text();

    expect(body.trim()).not.toBe("");
    expect(body).not.toContain("<html");
  });
});

test.describe("Smoke: dynamic slug pages", { tag: "@smoke" }, () => {
  test("all CMS pages load without errors", async ({
    page,
    slugPages,
    baseURL,
  }) => {
    test.setTimeout(5 * 60_000);

    const allSlugs = [...slugPages.pages, ...slugPages.blogs];

    expect(allSlugs.length).toBeGreaterThan(0);

    const failures: { slug: string; reason: string }[] = [];

    for (const slug of allSlugs) {
      const url = `${baseURL}${slug}`;
      const response = await page.goto(url);
      const status = response?.status() ?? 0;

      if (status !== 200) {
        failures.push({ slug, reason: `status ${status}` });
        continue;
      }

      const title = await page.title();

      if (/404|not found/iu.test(title)) {
        failures.push({ slug, reason: "page shows 404" });
        continue;
      }

      const hasContent = await page.evaluate(
        // oxlint-disable-next-line unicorn/prefer-dom-node-text-content -- innerText counts rendered text only; textContent also counts the inline <script> bodies Next.js puts in <body>, so this check would always pass.
        () => document.body.innerText.trim().length > 0,
      );

      if (!hasContent) {
        failures.push({ slug, reason: "page has no visible content" });
      }
    }

    if (failures.length > 0) {
      const report = failures.map((f) => `  ${f.slug}: ${f.reason}`).join("\n");
      throw new Error(`${failures.length} page(s) failed:\n${report}`);
    }
  });
});
