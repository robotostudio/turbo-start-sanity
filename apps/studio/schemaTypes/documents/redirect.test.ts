import type { SanityClient } from "sanity";
import { describe, expect, it } from "vitest";

import { validateRedirectLoop } from "./redirect";

type Doc = {
  _id: string;
  status: string;
  source: { current: string };
  destination: { current: string };
};

// Applies the status clause only when the query has it, so dropping it from
// the validator makes the rename-back test fail.
function clientWith(docs: Doc[]): SanityClient {
  return {
    fetch: (query: string, params: { slug: string; ids: string[] }) =>
      Promise.resolve(
        docs.filter(
          (d) =>
            !params.ids.includes(d._id) &&
            (!query.includes('status == "active"') || d.status === "active") &&
            (d.source.current === params.slug ||
              d.destination.current === params.slug)
        )
      ),
  } as unknown as SanityClient;
}

const doc = (_id: string, from: string, to: string, status = "active") => ({
  _id,
  status,
  source: { current: from },
  destination: { current: to },
});

describe("validateRedirectLoop", () => {
  it("flags an active redirect that touches the same slug", async () => {
    const client = clientWith([doc("r-a", "/a", "/b")]);

    await expect(
      validateRedirectLoop(client, { _id: "r-b", slug: "/b" })
    ).resolves.toBe(true);
  });

  it("ignores an inactive one, so a rename back can still be published", async () => {
    // auto-redirect deactivated /a -> /b and wrote /b -> /a on a rename back.
    const client = clientWith([
      doc("r-a", "/a", "/b", "inactive"),
      doc("r-b", "/b", "/a"),
    ]);

    await expect(
      validateRedirectLoop(client, { _id: "drafts.r-b", slug: "/b" })
    ).resolves.toBe(false);
  });
});
