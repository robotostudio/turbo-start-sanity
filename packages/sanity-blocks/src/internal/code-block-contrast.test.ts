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
  const match = new RegExp(`\\n\\s*${property}:\\s*([^;]+);`, "u").exec(body);

  if (!match?.[1]) {
    throw new Error(`${property} not declared`);
  }

  return match[1].trim();
}

function resolve(value: string, tokens: Record<string, string>): string {
  const ref = /^var\((--[\w-]+)\)$/u.exec(value);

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
      /\n\s*(--[\w-]+):\s*([^;]+);/gu,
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
  const match = /^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/u.exec(oklch);

  if (!match) {
    throw new Error(`Not a plain oklch() colour: ${oklch}`);
  }

  const l = Number(match[1]);
  const c = Number(match[2]);
  const h = Number(match[3]);
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const m = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const s = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const n = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  const clamp = (x: number) => Math.min(1, Math.max(0, x));

  return [
    clamp(4.0767416621 * m - 3.3077115913 * s + 0.2309699292 * n),
    clamp(-1.2684380046 * m + 2.6097574011 * s - 0.3413193965 * n),
    clamp(-0.0041960863 * m - 0.7034186147 * s + 1.707614701 * n),
  ];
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
): Rgb {
  const mix = /^color-mix\(in oklab, (.+) ([\d.]+)%, transparent\)$/u.exec(
    value,
  );

  if (!mix?.[1] || !mix[2]) {
    return linearRgb(resolve(value, tokens));
  }

  const alpha = Number(mix[2]) / 100;
  const [r, g, b] = linearRgb(resolve(mix[1], tokens));

  const blend = (x: number, under: number) =>
    decode(alpha * encode(x) + (1 - alpha) * encode(under));

  return [
    blend(r, background[0]),
    blend(g, background[1]),
    blend(b, background[2]),
  ];
}

const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function contrast(foreground: Rgb, background: Rgb) {
  const high = Math.max(luminance(foreground), luminance(background));
  const low = Math.min(luminance(foreground), luminance(background));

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
