import { SocialGrid } from "@workspace/sanity-blocks/social-grid/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("the SocialGrid renders the header and social cards", () => {
  const html = renderToStaticMarkup(
    <SocialGrid
      eyebrow="Socials"
      socials={[
        {
          _key: "s1",
          platform: "reddit",
          label: "Reddit",
          href: "https://reddit.com/r/example",
          openInNewTab: true,
        },
        {
          _key: "s2",
          platform: "github",
          label: "GitHub",
          href: "https://github.com/example",
        },
      ]}
      subtitle="Join our community today and stay updated."
      title="Join our community"
    />,
  );

  const missing = [
    "Socials",
    "Join our community",
    "Join our community today and stay updated.",
    "Reddit",
    "GitHub",
    'href="https://reddit.com/r/example"',
    'target="_blank"',
    "bg-accent-green",
  ].filter((part) => !html.includes(part));

  expect(missing).toStrictEqual([]);
});

test("the SocialGrid renders a card without a link", () => {
  const html = renderToStaticMarkup(
    <SocialGrid
      socials={[{ _key: "s1", platform: "youtube", label: "YouTube" }]}
      title="Follow us"
    />,
  );

  expect(html).toMatch(/YouTube/u);
  expect(html).not.toContain("<a ");
});

test("the SocialGrid renders nothing when there are no socials", () => {
  const html = renderToStaticMarkup(<SocialGrid title="Join our community" />);

  expect(html).toBe("");
});
