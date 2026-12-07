import type { QueryGlobalSeoSettingsResult } from "@workspace/sanity/types";

type GlobalSettings = NonNullable<QueryGlobalSeoSettingsResult>;

/** The Settings fields the navbar and its drawer read. */
export type NavbarSettings = Pick<GlobalSettings, "siteTitle"> & {
  logos: Pick<NonNullable<GlobalSettings["logos"]>, "logo" | "logoDark">;
};

/** Cuts Settings down to what the navbar reads. The navbar is a client
 * component, so every field passed to it is serialized into the page. */
export function navbarSettings(
  settings: QueryGlobalSeoSettingsResult,
): NavbarSettings | null {
  if (!settings) {
    return null;
  }

  const { siteTitle, logos } = settings;

  return {
    siteTitle,
    logos: { logo: logos?.logo ?? null, logoDark: logos?.logoDark ?? null },
  };
}
