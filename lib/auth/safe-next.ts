/**
 * Validates and sanitizes the `next` redirect parameter to prevent open redirect attacks.
 * Uses origin-parse comparison to defend against control-character origin bypass.
 *
 * @param next - The next parameter from search params
 * @returns A safe path to redirect to, or "/dashboard" if invalid
 */
export function safeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/")) return "/dashboard";
  const base = "http://n"; // dummy origin, works in node + browser
  let url: URL;
  try { url = new URL(next, base); } catch { return "/dashboard"; }
  if (url.origin !== base) return "/dashboard";
  return url.pathname + url.search + url.hash;
}
