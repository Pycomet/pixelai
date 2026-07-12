import {
  GithubAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "./client";

export function buildUserDocPayload(
  user: Pick<User, "displayName" | "email" | "photoURL">,
  existing: { plan?: string; quotaUsedToday?: number } | undefined,
): {
  displayName: string;
  email: string;
  photoURL: string | null;
  plan?: "free";
  quotaUsedToday?: number;
  quotaResetAt?: null;
  createdAt?: ReturnType<typeof serverTimestamp>;
} {
  const profile = {
    displayName: user.displayName ?? "",
    email: user.email ?? "",
    photoURL: user.photoURL ?? null,
  };

  if (existing !== undefined) {
    // firestore.rules only allows owners to update profile fields on an
    // existing users/{uid} doc (plan/quota are server-managed). Never
    // include plan/quota keys here, or the whole write gets denied.
    return profile;
  }

  return {
    ...profile,
    plan: "free" as const,
    quotaUsedToday: 0,
    quotaResetAt: null,
    createdAt: serverTimestamp(),
  };
}

export async function ensureUserDoc(user: User): Promise<void> {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  await setDoc(ref, buildUserDocPayload(user, snap.exists() ? (snap.data() as never) : undefined), {
    merge: true,
  });
}

export async function signInWithGoogle() {
  const cred = await signInWithPopup(auth, new GoogleAuthProvider());
  await ensureUserDoc(cred.user);
  return cred.user;
}

export async function signInWithGithub() {
  const cred = await signInWithPopup(auth, new GithubAuthProvider());
  await ensureUserDoc(cred.user);
  return cred.user;
}

export async function signInWithPassword(email: string, password: string) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  await ensureUserDoc(cred.user);
  return cred.user;
}

export async function registerWithPassword(displayName: string, email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(cred.user, { displayName });
  await ensureUserDoc(cred.user);
  return cred.user;
}

export const sendReset = (email: string) => sendPasswordResetEmail(auth, email);
export const signOutUser = () => signOut(auth);
