import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const VALID = {
  NEXT_PUBLIC_SANITY_PROJECT_ID: "abc123",
  NEXT_PUBLIC_SANITY_DATASET: "production",
  NEXT_PUBLIC_SANITY_STUDIO_URL: "https://studio.example.com",
};

// `client.ts` validates `process.env` once, at import.
async function loadEnv(vars: Record<string, string | undefined>) {
  for (const [name, value] of Object.entries(vars)) {
    vi.stubEnv(name, value);
  }
  vi.resetModules();
  const { env } = await import("./client.js");
  return env;
}

describe("client env", () => {
  beforeEach(() => {
    // Start from no Vercel or Sanity vars, whatever the shell exports.
    for (const name of [
      ...Object.keys(VALID),
      "NEXT_PUBLIC_SANITY_API_VERSION",
      "NEXT_PUBLIC_SITE_URL",
      "NEXT_PUBLIC_VERCEL_ENV",
      "NEXT_PUBLIC_VERCEL_URL",
      "NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL",
    ]) {
      vi.stubEnv(name, undefined);
    }
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("defaults the Vercel vars to localhost when only the Sanity vars are set", async () => {
    const env = await loadEnv(VALID);
    expect(env.NEXT_PUBLIC_SANITY_PROJECT_ID).toBe("abc123");
    expect(env.NEXT_PUBLIC_VERCEL_ENV).toBe("development");
    expect(env.NEXT_PUBLIC_VERCEL_URL).toBe("http://localhost:3000");
  });

  it("prefixes a deployed Vercel host with https", async () => {
    const env = await loadEnv({
      ...VALID,
      NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL: "example.vercel.app",
    });
    expect(env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL).toBe(
      "https://example.vercel.app"
    );
  });

  it.each(Object.keys(VALID))("fails fast when %s is missing", async (name) => {
    await expect(loadEnv({ ...VALID, [name]: undefined })).rejects.toThrow(
      /Invalid environment variables/
    );
  });

  it("treats a blank API version as unset, so the client falls back to its default", async () => {
    const env = await loadEnv({ ...VALID, NEXT_PUBLIC_SANITY_API_VERSION: "" });
    expect(env.NEXT_PUBLIC_SANITY_API_VERSION).toBeUndefined();
  });

  it("rejects a site URL that is not a URL", async () => {
    await expect(
      loadEnv({ ...VALID, NEXT_PUBLIC_SITE_URL: "example.com" })
    ).rejects.toThrow(/Invalid environment variables/);
  });
});
