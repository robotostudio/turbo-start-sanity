/**
 * The key of a menu link's icon in `MenuLinkIcons`. Sanity keeps `_key`
 * unique only within one array, so two columns can hold links with the same
 * `_key`; the column's key tells them apart. The prefix also keeps a raw
 * `__proto__` link key from becoming the object's prototype.
 */
export function menuLinkIconKey(columnKey: string, linkKey: string): string {
  return `${columnKey}:${linkKey}`;
}
