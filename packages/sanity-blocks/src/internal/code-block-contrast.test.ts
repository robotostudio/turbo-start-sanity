import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

import { expect, test } from "vitest";

// The gutter is aria-hidden but still read by sighted visitors, so its
// numbers need WCAG 1.4.3 AA (4.5:1) against their own background.
const css = readFileSync(
  createRequire(import.meta.url).resolve("@workspace/ui/globals.css"),
  "utf8",
);

function block(selector: string) {
  const start = css.indexOf(`\n${selector} {`);

  if (start === -1) {
    throw new Error(`${selector} not found in globals.css`);
  }

  return css.slice(start, css.indexOf("\n}", start));
}

function declaration(body: string, property: string) {
  const match = new RegExp(`\\n\\s*${property}:\\s*([^;]+);`).exec(body);

  if (!match?.[1]) {
    throw new Error(`${property} not declared`);
  }

  return match[1].trim();
}

function resolve(value: string, tokens: Record<string, string>): string {
  const ref = /^var\((--[\w-]+)\)$/.exec(value);

  if (!ref?.[1]) {
    return value;
  }

  const next = tokens[ref[1]];

  if (!next) {
    throw new Error(`${ref[1]} not defined`);
  }

  return resolve(next, tokens);
}

function tokensFor(theme: "light" | "dark") {
  const tokens: Record<string, string> = {};

  const bodies =
    theme === "light" ? [block(":root")] : [block(":root"), block(".dark")];

  for (const body of bodies) {
    for (const [, name, value] of body.matchAll(
      /\n\s*(--[\w-]+):\s*([^;]+);/g,
    )) {
      if (name && value) {
        tokens[name] = value.trim();
      }
    }
  }

  return tokens;
}

type Rgb = [number, number, number];

// OKLCH to linear sRGB, with Björn Ottosson's OKLab matrices.
function linearRgb(oklch: string): Rgb {
  const match = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/.exec(oklch);

  if (!match) {
    throw new Error(`Not a plain oklch() colour: ${oklch}`);
  }

  const [l, c, h] = match.slice(1).map(Number) as Rgb;
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const m = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const s = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const n = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  const rgb: Rgb = [
    4.0767416621 * m - 3.3077115913 * s + 0.2309699292 * n,
    -1.2684380046 * m + 2.6097574011 * s - 0.3413193965 * n,
    -0.0041960863 * m - 0.7034186147 * s + 1.707614701 * n,
  ];

  return rgb.map((x) => Math.min(1, Math.max(0, x))) as Rgb;
}

const encode = (x: number) =>
  x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;

const decode = (x: number) =>
  x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;

// A colour mixed with `transparent` is that colour at partial alpha, which
// the browser composites over the background in gamma-encoded sRGB.
function composite(
  value: string,
  background: Rgb,
  tokens: Record<string, string>,
) {
  const mix = /^color-mix\(in oklab, (.+) ([\d.]+)%, transparent\)$/.exec(
    value,
  );

  if (!mix?.[1] || !mix[2]) {
    return linearRgb(resolve(value, tokens));
  }

  const alpha = Number(mix[2]) / 100;
  const color = linearRgb(resolve(mix[1], tokens));

  return color.map((x, i) =>
    decode(alpha * encode(x) + (1 - alpha) * encode(background[i] as number)),
  ) as Rgb;
}

const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function contrast(foreground: Rgb, background: Rgb) {
  const [high, low] = [luminance(foreground), luminance(background)].sort(
    (x, y) => y - x,
  ) as [number, number];

  return (high + 0.05) / (low + 0.05);
}

test.each(["light", "dark"] as const)(
  "code gutter line numbers reach 4.5:1 in %s mode",
  (theme) => {
    const tokens = tokensFor(theme);
    const gutter = block(".rich-code-gutter");

    const background = linearRgb(
      resolve(declaration(gutter, "background-color"), tokens),
    );

    const color = composite(declaration(gutter, "color"), background, tokens);

    expect(contrast(color, background)).toBeGreaterThanOrEqual(4.5);
  },
);
