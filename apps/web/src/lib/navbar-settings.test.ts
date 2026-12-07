import type { QueryGlobalSeoSettingsResult } from "@workspace/sanity/types";
import { describe, expect, it } from "vitest";

import { navbarSettings } from "@/lib/navbar-settings";

const image = (id: string) => ({
  id,
  preview: null,
  alt: null,
  hotspot: null,
  crop: null,
});

const settings: QueryGlobalSeoSettingsResult = {
  _id: "settings",
  _type: "settings",
  siteTitle: "Turbo Start",
  logos: {
    logo: image("logo"),
    logoDark: image("logo-dark"),
    footerLogo: image("footer-logo"),
  },
  favicon: { svg: "https://cdn.example/favicon.svg", ico: null },
  ogImage: "https://cdn.example/og.jpg",
  siteDescription: "A starter",
  socialLinks: {
    linkedin: "https://linkedin.example",
    facebook: null,
    twitter: null,
    instagram: null,
    youtube: null,
    reddit: null,
  },
};

describe(navbarSettings, () => {
  it("keeps only the title and the two navbar logos", () => {
    expect(navbarSettings(settings)).toStrictEqual({
      siteTitle: "Turbo Start",
      logos: { logo: image("logo"), logoDark: image("logo-dark") },
    });
  });

  it("returns null when Settings is missing", () => {
    expect(navbarSettings(null)).toBeNull();
  });
});
