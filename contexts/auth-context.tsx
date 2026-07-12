"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { createContext, useContext, useEffect, useState } from "react";
import { auth } from "@/lib/firebase/client";

type AuthContextValue = { user: User | null; loading: boolean };

const AuthContext = createContext<AuthContextValue>({ user: null, loading: true });

// Dev/e2e only: skip subscribing to Firebase auth state entirely so the
// provider doesn't depend on real (or even dummy) Firebase config being
// reachable. Paired with AuthGate's client-side bypass and
// lib/firebase/client.ts's dev-bypass auth stand-in. Both `NODE_ENV` and
// `NEXT_PUBLIC_AUTH_DEV_BYPASS` are inlined at build time by Next, so this
// collapses to a compile-time `false` in production builds — never set this
// in production regardless (see .env.example).
const DEV_BYPASS =
  process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_AUTH_DEV_BYPASS === "1";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // Bypass mode starts "resolved" (not loading) since there's no auth state
  // to wait on; the effect below never calls setLoading in that mode.
  const [loading, setLoading] = useState(!DEV_BYPASS);

  useEffect(() => {
    if (DEV_BYPASS) return;
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  return <AuthContext.Provider value={{ user, loading }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
