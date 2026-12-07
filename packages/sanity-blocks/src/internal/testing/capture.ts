/** One capture group of `pattern`'s first match in `text`, or "" with none. */
export function capture(pattern: RegExp, text: string, group = 1): string {
  return pattern.exec(text)?.[group] || "";
}
