/**
 * Validates and sanitizes the `next` redirect parameter to prevent open redirect attacks.
 * Only allows relative paths that start with "/" and don't start with "//" or "/\".
 *
 * @param next - The next parameter from search params
 * @returns A safe path to redirect to, or "/dashboard" if invalid
 */
export function safeNextPath(next: string | null | undefined): string {
  if (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")) {
    return next;
  }
  return "/dashboard";
}
