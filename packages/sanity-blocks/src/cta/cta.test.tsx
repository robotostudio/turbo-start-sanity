import { CTABlock } from "@workspace/sanity-blocks/cta/index";
import { renderToStaticMarkup } from "react-dom/server";

test("CTABlock renders primary content", () => {
  const html = renderToStaticMarkup(
    <CTABlock
      eyebrow="Contact"
      title="Launch with confidence"
      buttons={[{ _key: "btn-1", href: "/contact", text: "Contact us" }]}
    />
  );

  expect(html).toMatch(/Launch with confidence/);
  expect(html).toMatch(/Contact us/);
});

test("CTABlock renders no empty heading without a title", () => {
  const html = renderToStaticMarkup(<CTABlock title={null} />);

  expect(html).not.toContain("<h2");
});

test("CTABlock lets a long button label wrap instead of clipping", () => {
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
    />
  );
  const anchor = html.match(/<a [^>]*class="([^"]*)"/)?.[1] ?? "";

  expect(anchor).toContain("whitespace-normal");
  expect(anchor).toContain("max-w-full");
  expect(anchor).toContain("wrap-anywhere");
  expect(anchor).not.toContain("whitespace-nowrap");
});
