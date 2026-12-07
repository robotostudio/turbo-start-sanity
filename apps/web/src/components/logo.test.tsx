import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";

// oxlint-disable-next-line roboto/no-module-mocking, vitest/prefer-import-in-mock -- the image and URL helpers read @workspace/env/client directly; a partial env fails the typed form
vi.mock("@workspace/env/client", () => ({
  env: {
    NEXT_PUBLIC_SANITY_PROJECT_ID: "test-project-id",
    NEXT_PUBLIC_SANITY_DATASET: "production",
  },
}));

const { Logo } = await import("@/components/logo");

const image = { id: "image-abc123def456-420x64-png" };

// The footer and drawer logos sit below the fold or behind a closed drawer.
test("a logo loads lazily unless it asks for priority", () => {
  const lazy = renderToStaticMarkup(<Logo image={image} />);
  const eager = renderToStaticMarkup(<Logo image={image} priority />);

  expect(lazy).toContain('loading="lazy"');
  expect(lazy).not.toContain('loading="eager"');
  expect(eager).toContain('loading="eager"');
});

test("a lazy logo renders no blurred placeholder", () => {
  const html = renderToStaticMarkup(
    <Logo image={{ ...image, preview: "data:image/png;base64,AAAA" }} />,
  );

  expect(html).toContain('loading="lazy"');
  expect(html).not.toContain("data-lqip");
});
