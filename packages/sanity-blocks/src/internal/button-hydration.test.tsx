import { Button } from "@workspace/ui/components/button";
import type { ReactElement } from "react";

// A blanket suppressHydrationWarning on Button hid every attribute mismatch
// on every button across the site (ROB-4652). Keep it off the shared
// component: a caller that truly needs it can still pass it as a prop.
test("Button does not suppress hydration warnings by default", () => {
  const element = Button({ children: "Go" }) as ReactElement<{
    suppressHydrationWarning?: boolean;
  }>;

  expect(element.props.suppressHydrationWarning).toBeUndefined();
});

test("Button still forwards suppressHydrationWarning when a caller passes it", () => {
  const element = Button({
    children: "Go",
    suppressHydrationWarning: true,
  }) as ReactElement<{ suppressHydrationWarning?: boolean }>;

  expect(element.props.suppressHydrationWarning).toBe(true);
});
