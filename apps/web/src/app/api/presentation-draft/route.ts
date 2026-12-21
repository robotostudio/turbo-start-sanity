import { client } from "@workspace/sanity/client";
import { readToken } from "@workspace/sanity/live";
import { defineEnableDraftMode } from "next-sanity/draft-mode";

// A placeholder token would 401 at Sanity and surface as a 500, so answer 503.
const enable =
  readToken === false
    ? undefined
    : defineEnableDraftMode({
        client: client.withConfig({ token: readToken }),
      });

export async function GET(request: Request): Promise<Response> {
  if (!enable) {
    return new Response(
      "Service Unavailable: SANITY_API_READ_TOKEN is missing or not a Sanity token (sk…)",
      { status: 503 },
    );
  }

  return enable.GET(request);
}
