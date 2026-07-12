import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

const REQUIRED_ENV_KEYS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
] as const;

function initFirebaseApp(): FirebaseApp {
  // Guard against re-initializing on Fast Refresh / HMR.
  if (getApps().length) return getApps()[0];

  const missing = REQUIRED_ENV_KEYS.filter((key) => !process.env[key]);
  if (missing.length) {
    throw new Error(`Missing required Firebase env var(s): ${missing.join(", ")}`);
  }

  return initializeApp({
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
}

// This module is the *client* Firebase SDK (see admin.ts for the server-side
// equivalent) — `firebaseApp`/`auth`/`db` are only ever meaningfully used in
// the browser. We gate real initialization behind `typeof window` rather than
// a Proxy-based lazy wrapper: Firebase's modular functions perform `instanceof`
// checks on these values internally (e.g. `doc()` asserts
// `firestoreInstance instanceof Firestore`), which a `Proxy({} as Firestore, ...)`
// wrapper would fail, since the proxy's prototype chain doesn't match without
// a full transparent-proxy implementation. Gating on `typeof window` instead
// means:
//   - `pnpm build` / SSR / vitest all run in Node, where `window` is
//     undefined, so importing this module is a no-op and never throws even
//     with zero NEXT_PUBLIC_FIREBASE_* vars set.
//   - The only place `firebaseApp`/`auth`/`db` are ever real is the browser,
//     where they are genuine, unwrapped SDK instances (no proxy pitfalls),
//     and missing env vars throw a clear, complete error immediately.
const isBrowser = typeof window !== "undefined";

export const firebaseApp: FirebaseApp = isBrowser
  ? initFirebaseApp()
  : (undefined as unknown as FirebaseApp);

export const auth: Auth = isBrowser ? getAuth(firebaseApp) : (undefined as unknown as Auth);

export const db: Firestore = isBrowser ? getFirestore(firebaseApp) : (undefined as unknown as Firestore);
