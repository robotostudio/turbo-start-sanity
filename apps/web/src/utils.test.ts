import { beforeEach, describe, expect, it, vi } from "vitest";

const env: Record<string, string | undefined> = {};

// oxlint-disable-next-line vitest/prefer-import-in-mock -- utils.ts reads @workspace/env/client directly; a mutable partial env fails the typed form
vi.mock("@workspace/env/client", () => ({ env }));

const { getBaseUrl, getSiteName, parseBlogPageParam } = await import("./utils");

describe("getBaseUrl", () => {
  beforeEach(() => {
    for (const key of Object.keys(env)) {
      Reflect.deleteProperty(env, key);
    }

    env.NEXT_PUBLIC_VERCEL_ENV = "development";
    env.NEXT_PUBLIC_VERCEL_URL = "https://preview.example.vercel.app";
    env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL = "https://example.com";
  });

  it("uses NEXT_PUBLIC_SITE_URL over the Vercel vars, without a trailing slash", () => {
    env.NEXT_PUBLIC_SITE_URL = "https://site.example.org/";
    env.NEXT_PUBLIC_VERCEL_ENV = "production";

    expect(getBaseUrl()).toBe("https://site.example.org");
  });

  it.each([
    ["production", "https://example.com"],
    ["preview", "https://preview.example.vercel.app"],
    ["development", "http://localhost:3000"],
  ])("on Vercel env %s with no site URL, returns %s", (vercelEnv, expected) => {
    env.NEXT_PUBLIC_VERCEL_ENV = vercelEnv;

    expect(getBaseUrl()).toBe(expected);
  });
});

describe("parseBlogPageParam", () => {
  it.each([
    [null, 1],
    [undefined, 1],
    ["", 1],
    ["1", 1],
    ["7", 7],
    ["1000", 1000],
    ["1001", 0],
    ["0", 0],
    ["-1", 0],
    ["1.5", 0],
    ["abc", 0],
  ])("%j → %j", (page, expected) => {
    expect(parseBlogPageParam(page)).toBe(expected);
  });
});

describe("getSiteName", () => {
  it("keeps a Settings title on one line", () => {
    expect(getSiteName("  Acme \n Rockets ")).toBe("Acme Rockets");
  });

  it("falls back to the site's domain when the title is missing or blank", () => {
    expect([getSiteName(null), getSiteName(" \n ")]).toStrictEqual([
      "localhost:3000",
      "localhost:3000",
    ]);
  });
});
