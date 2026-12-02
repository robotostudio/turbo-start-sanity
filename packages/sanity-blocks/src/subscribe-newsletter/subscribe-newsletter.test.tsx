import { SubscribeNewsletter } from "@workspace/sanity-blocks/subscribe-newsletter/index";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";

test("the SubscribeNewsletter renders text sections", () => {
  const html = renderToStaticMarkup(
    <SubscribeNewsletter
      action="/api/subscribe"
      method="post"
      title="Subscribe"
      subTitle={[
        {
          _type: "block",
          _key: "block-1",
          children: [{ _type: "span", text: "Product updates." }],
        },
      ]}
    />,
  );

  expect(html).toMatch(/Subscribe/u);
  expect(html).toMatch(/Product updates/u);
  expect(html).toContain('action="/api/subscribe"');
  expect(html).toContain('method="post"');
});
