"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/auth-context";

/**
 * Client-side route gate. Redirects to /login when signed out.
 *
 * UX only — this does not secure any data. Server-side authorization
 * (API routes, Firestore rules) is the actual security boundary.
 */
// Dev/e2e only: when set, AuthGate renders its children without waiting for
// (or redirecting based on) Firebase auth state. Paired with the server-side
// AUTH_DEV_BYPASS (see verify-request.ts) so the whole request can be smoke
// tested without a signed-in Firebase user. Both `NODE_ENV` and
// `NEXT_PUBLIC_AUTH_DEV_BYPASS` are inlined at build time by Next, so the
// `NODE_ENV !== "production"` guard collapses to a compile-time `false` in
// production builds — never set this in production regardless.
const DEV_BYPASS =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_AUTH_DEV_BYPASS === "1";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (DEV_BYPASS) return;
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, router, pathname]);

  // Short-circuit before touching the context's loading/user values — with
  // no Firebase user configured for the smoke test, those never resolve to
  // "signed in".
  if (DEV_BYPASS) return <>{children}</>;

  if (loading) {
    return (
      <div className="p-8">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!user) return null;

  return <>{children}</>;
}
