import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

<<<<<<< HEAD
const LOCAL_ADMIN_TOKEN_KEY = 'tapdilli_local_admin_token';

=======
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

<<<<<<< HEAD
export function getLocalAdminToken(): string | null {
  try {
    return localStorage.getItem(LOCAL_ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setLocalAdminToken(token: string): void {
  try {
    localStorage.setItem(LOCAL_ADMIN_TOKEN_KEY, token);
  } catch {
    // Ignore storage quota issues
  }
}

export function clearLocalAdminToken(): void {
  try {
    localStorage.removeItem(LOCAL_ADMIN_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export const logOut = async () => {
  clearLocalAdminToken();
  await signOut(auth);
};
=======
export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOut = () => signOut(auth);
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
<<<<<<< HEAD
  const token = user ? await user.getIdToken() : getLocalAdminToken();
  if (!token) {
    throw new Error('Admin sign-in is required.');
  }
=======
  if (!user) {
    throw new Error('Admin sign-in is required.');
  }
  const token = await user.getIdToken();
>>>>>>> 081256559e9dc241a6efa2ce9f5e237b5571577f
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
