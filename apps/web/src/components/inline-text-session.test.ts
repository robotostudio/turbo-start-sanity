import { describe, expect, it } from "vitest";

import { trySave } from "./inline-text-session";

describe("trySave()", () => {
  it("resolves true when the patch goes through", async () => {
    await expect(
      trySave(async () => {
        await Promise.resolve();
      }, "title"),
    ).resolves.toBe(true);
  });

  it("resolves false when getDocument throws for an untracked id", async () => {
    await expect(
      trySave(() => {
        throw new Error("untracked id");
      }, "title"),
    ).resolves.toBe(false);
  });

  it("resolves false when the patch rejects on a missing snapshot", async () => {
    await expect(
      trySave(async () => {
        await Promise.reject(new Error("Snapshot not found"));
      }, "title"),
    ).resolves.toBe(false);
  });
});
