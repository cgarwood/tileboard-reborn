/**
 * A URL as a CSS `url("…")` value. Quotes, backslashes and newlines are percent-encoded, so URLs
 * with spaces, parentheses or quotes (signed media paths, file names) still parse.
 */
export function cssUrl(url: string): string {
  return `url("${url.replace(/["\\\n]/g, encodeURIComponent)}")`;
}
