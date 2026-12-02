import { SocialGrid } from "@workspace/sanity-blocks/social-grid/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("socialGrid renders the header and social cards", () => {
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

  expect(html).toMatch(/Socials/u);
  expect(html).toMatch(/Join our community/u);
  expect(html).toMatch(/Join our community today and stay updated\./u);
  expect(html).toMatch(/Reddit/u);
  expect(html).toMatch(/GitHub/u);
  expect(html).toMatch(/href="https:\/\/reddit\.com\/r\/example"/u);
  expect(html).toContain('target="_blank"');
  expect(html).toContain("bg-accent-green");
});

test("socialGrid renders a card without a link", () => {
  const html = renderToStaticMarkup(
    <SocialGrid
      socials={[{ _key: "s1", platform: "youtube", label: "YouTube" }]}
      title="Follow us"
    />,
  );

  expect(html).toMatch(/YouTube/u);
  expect(html).not.toContain("<a ");
});

test("socialGrid renders nothing when there are no socials", () => {
  const html = renderToStaticMarkup(<SocialGrid title="Join our community" />);

  expect(html).toBe("");
});
