/** The resolutions every path picks between. */
export type DeliveryRung = "1080p" | "720p" | "480p";

export interface Connection {
  effectiveType?: string;
  saveData?: boolean;
}

/**
 * The rendition for this screen and connection.
 *
 * Split from the globals so it is testable: `deliveryRung` reads them, this
 * decides. `saveData` and `effectiveType` are Chromium-only, so Safari and
 * Firefox fall through to the width, which is the answer they had before.
 */
export function rungFor(width: number, connection?: Connection): DeliveryRung {
  if (
    connection?.saveData === true ||
    /(^|-)2g$/u.test(connection?.effectiveType || "")
  ) {
    return "480p";
  }

  return width >= 1280 ? "1080p" : "720p";
}
