import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

// Next only statically inlines `process.env.NEXT_PUBLIC_*` when the member
// expression is written out literally at the usage site — a dynamic lookup
// like `process.env[key]` is invisible to its build-time replacement pass, so
// in a production browser bundle every one of these would read as
// `undefined` and initFirebaseApp() would always throw. Keeping the literal
// expressions here (and reusing this exact object as the initializeApp()
// config below) is what makes inlining work.
const ENV_VALUES: Record<string, string | undefined> = {
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function initFirebaseApp(): FirebaseApp {
  // Guard against re-initializing on Fast Refresh / HMR.
  if (getApps().length) return getApps()[0];

  const missing = Object.entries(ENV_VALUES)
    .filter(([, value]) => !value)
    .map(([key]) => key);
  if (missing.length) {
    throw new Error(`Missing required Firebase env var(s): ${missing.join(", ")}`);
  }

  return initializeApp({
    apiKey: ENV_VALUES.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: ENV_VALUES.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: ENV_VALUES.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: ENV_VALUES.NEXT_PUBLIC_FIREBASE_APP_ID,
  });
}

// Builds a lazy, throwing stand-in for a client-only Firebase service
// (Auth / Firestore) so an accidental server-side access fails with a clear
// diagnostic instead of an opaque `TypeError` on `undefined`. Constructing
// the Proxy itself never throws — only property access does — which keeps
// module import side-effect-free.
function createServerSentinel<T extends object>(name: string): T {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        // Exceptions kept minimal and commented: `then` is probed when
        // something checks whether this value is thenable (e.g. an
        // accidental `await`), and the well-known symbols are probed by
        // logging/coercion (`console.log`, template literals). Neither
        // indicates real usage, so we return `undefined` instead of
        // throwing to avoid false triggers.
        if (prop === "then" || prop === Symbol.toPrimitive || prop === Symbol.toStringTag) {
          return undefined;
        }
        throw new Error(
          `Firebase client SDK (${name}) was accessed outside the browser. Use it only inside client components' effects/handlers; for server code use lib/firebase/admin.ts.`,
        );
      },
    },
  ) as T;
}

// This module is the *client* Firebase SDK (see admin.ts for the server-side
// equivalent) — `firebaseApp`/`auth`/`db` are only ever meaningfully used in
// the browser. We gate real initialization behind `typeof window` because
// Firebase's modular functions perform `instanceof` checks on these values
// internally (e.g. `doc()` asserts `firestoreInstance instanceof Firestore`),
// so in the browser `auth`/`db` must be genuine, unwrapped SDK instances —
// no proxy wrapping there. Outside the browser, where nothing should ever
// legitimately touch `auth`/`db`, we hand back throwing Proxy sentinels
// instead of `undefined` so an accidental server-side access (e.g.
// `auth.currentUser` at render time) fails with a clear diagnostic pointing
// at the mistake, rather than an opaque "Cannot read properties of
// undefined" TypeError. Net effect:
//   - `pnpm build` / SSR / vitest all run in Node, where `window` is
//     undefined, so importing this module is a no-op and never throws even
//     with zero NEXT_PUBLIC_FIREBASE_* vars set — the sentinels only throw
//     on actual property access, not on creation.
//   - The only place `firebaseApp`/`auth`/`db` are ever real is the browser,
//     where they are genuine, unwrapped SDK instances, and missing env vars
//     throw a clear, complete error immediately.
const isBrowser = typeof window !== "undefined";

// Dev/e2e only: when set, skip real Firebase initialization in the browser
// too (no NEXT_PUBLIC_FIREBASE_* env vars are expected to be configured for
// this mode — e.g. the Playwright smoke test). Paired with AuthGate's and
// AuthProvider's dev bypass (components/auth/auth-gate.tsx,
// contexts/auth-context.tsx). Both `NODE_ENV` and
// `NEXT_PUBLIC_AUTH_DEV_BYPASS` are inlined at build time by Next, so this
// collapses to a compile-time `false` in production builds — never set this
// in production regardless — see .env.example.
const DEV_BYPASS =
  isBrowser &&
  process.env.NODE_ENV !== "production" &&
  process.env.NEXT_PUBLIC_AUTH_DEV_BYPASS === "1";

// Inert stand-in for `auth` used only in the dev bypass path. Only the
// `currentUser` surface is touched by app code outside the (skipped)
// onAuthStateChanged subscription — e.g. `auth.currentUser?.getIdToken()`
// in hooks/use-generation.ts — so `currentUser: null` is enough to make
// that a safe no-op instead of a thrown error.
function createDevBypassAuth(): Auth {
  return { currentUser: null } as unknown as Auth;
}

export const firebaseApp: FirebaseApp = isBrowser && !DEV_BYPASS
  ? initFirebaseApp()
  : (undefined as unknown as FirebaseApp);

export const auth: Auth = DEV_BYPASS
  ? createDevBypassAuth()
  : isBrowser
    ? getAuth(firebaseApp)
    : createServerSentinel<Auth>("auth");

export const db: Firestore = isBrowser && !DEV_BYPASS
  ? getFirestore(firebaseApp)
  : createServerSentinel<Firestore>("db");
