import { CTABlock } from "@workspace/sanity-blocks/cta/index";
import { capture } from "@workspace/sanity-blocks/internal/testing/capture";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("the CTA block renders primary content", () => {
  const html = renderToStaticMarkup(
    <CTABlock
      eyebrow="Contact"
      title="Launch with confidence"
      buttons={[{ _key: "btn-1", href: "/contact", text: "Contact us" }]}
    />,
  );

  expect(html).toMatch(/Launch with confidence/u);
  expect(html).toMatch(/Contact us/u);
});

test("cTABlock renders no empty heading without a title", () => {
  const html = renderToStaticMarkup(<CTABlock title={null} />);

  expect(html).not.toContain("<h2");
});

test("cTABlock lets a long button label wrap instead of clipping", () => {
  const html = renderToStaticMarkup(
    <CTABlock
      buttons={[
        {
          _key: "btn-1",
          href: "/contact",
          text: "Book a call with our enterprise sales team",
        },
      ]}
      title="Launch with confidence"
    />,
  );

  const anchor = capture(/<a [^>]*class="([^"]*)"/u, html);

  expect(anchor).toContain("whitespace-normal");
  expect(anchor).toContain("max-w-full");
  expect(anchor).toContain("wrap-anywhere");
  expect(anchor).not.toContain("whitespace-nowrap");
});
