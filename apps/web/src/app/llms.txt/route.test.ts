import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/env/client", () => ({
  env: { NEXT_PUBLIC_VERCEL_ENV: "development" },
}));

vi.mock("@workspace/sanity/query", () => ({
  queryGlobalSeoSettings: "settings",
  querySitemapData: "index",
}));

vi.mock("@workspace/sanity/live", () => ({
  sanityFetch: async ({ query }: { query: string }) => ({
    data:
      query === "index"
        ? {
            slugPages: [{ slug: "/about" }],
            blogPages: [
              { slug: "/blog/ok", title: "Fine post" },
              {
                slug: "/blog/a) [x](javascript:alert(1)",
                title: "Evil] [x](javascript:alert(2)",
              },
            ],
          }
        : {
            siteTitle: "Site [x](javascript:alert(3))",
            siteDescription: "Hi [click](javascript:alert(4))\n# Not a heading",
          },
  }),
}));

const { GET } = await import("./route");

describe("llms.txt", () => {
  it("keeps every link inside its own target and label", async () => {
    const body = await (await GET()).text();

    expect(body).toMatch(/- \[About\]\(\S+\/about\.md\)/);
    expect(body).toMatch(/- \[Fine post\]\(\S+\/blog\/ok\.md\)/);
    // The title's `]` is escaped, so it cannot end the label, and the slug's
    // `)` sits inside the `<...>` target, so it cannot end the target.
    const base = body.match(/\[About\]\((\S+)\/about\.md\)/)?.[1];
    expect(body).toContain(
      String.raw`- [Evil\] \[x\](javascript:alert(2)](<` +
        `${base}/blog/a) [x](javascript:alert(1).md>)`
    );
  });

  it("escapes the site title and description", async () => {
    const body = await (await GET()).text();

    expect(body).toContain(String.raw`# Site \[x\](javascript:alert(3))`);
    expect(body).toContain(
      String.raw`> Hi \[click\](javascript:alert(4)) \# Not a heading`
    );
  });
});
