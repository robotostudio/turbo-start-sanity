/**
 * The most sync tags one revalidate call clears: the webhook route and the
 * `<SanityLive>` action both refuse a larger batch. A real live event carries
 * a handful.
 */
export const MAX_SYNC_TAGS = 1000;
