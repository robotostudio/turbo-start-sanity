import { afterEach, describe, expect, it, vi } from "vitest";

const VALID = {
  NEXT_PUBLIC_SANITY_PROJECT_ID: "abc123",
  NEXT_PUBLIC_SANITY_DATASET: "production",
  NEXT_PUBLIC_SANITY_STUDIO_URL: "https://studio.example.com",
};

// `client.ts` validates `process.env` once, at import.
async function loadEnv(vars: Record<string, string>) {
  for (const [name, value] of Object.entries({ ...VALID, ...vars })) {
    vi.stubEnv(name, value);
  }

  vi.resetModules();
  const { env } = await import("./client.js");

  return env;
}

describe("the Vercel URL transforms", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    "NEXT_PUBLIC_VERCEL_URL",
    "NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL",
  ] as const)("keeps a scheme already on %s", async (name) => {
    const env = await loadEnv({ [name]: "https://example.com" });

    expect(env[name]).toBe("https://example.com");
  });

  it("keeps http on a self-hosted origin", async () => {
    const env = await loadEnv({ NEXT_PUBLIC_VERCEL_URL: "http://example.com" });

    expect(env.NEXT_PUBLIC_VERCEL_URL).toBe("http://example.com");
  });

  it("matches the scheme case-insensitively", async () => {
    const env = await loadEnv({
      NEXT_PUBLIC_VERCEL_URL: "HTTPS://example.com",
    });

    expect(env.NEXT_PUBLIC_VERCEL_URL).toBe("HTTPS://example.com");
  });

  it("still adds https to a bare host and http to localhost", async () => {
    const env = await loadEnv({
      NEXT_PUBLIC_VERCEL_URL: "example.vercel.app",
      NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: "localhost:3000",
    });

    expect(env.NEXT_PUBLIC_VERCEL_URL).toBe("https://example.vercel.app");
    expect(env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL).toBe(
      "http://localhost:3000",
    );
  });
});
