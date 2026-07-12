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
) {
  return {
    displayName: user.displayName ?? "",
    email: user.email ?? "",
    photoURL: user.photoURL ?? null,
    ...(existing?.plan ? {} : { plan: "free" as const }),
    ...(existing?.quotaUsedToday !== undefined ? {} : { quotaUsedToday: 0, quotaResetAt: null }),
    ...(existing ? {} : { createdAt: serverTimestamp() }),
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
