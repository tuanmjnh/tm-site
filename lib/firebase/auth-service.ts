'use client';

import {
  browserLocalPersistence,
  getRedirectResult,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '@/lib/firebase/client';
import { getPlatformInfo } from '@/lib/utils/platform';

const REDIRECT_FLAG_KEY = 'google_auth_redirecting';

function setRedirectFlag(active: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      window.sessionStorage.setItem(REDIRECT_FLAG_KEY, 'true');
    } else {
      window.sessionStorage.removeItem(REDIRECT_FLAG_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function isRedirectingAuth(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(REDIRECT_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Initiates Google Sign-In across Desktop, Mobile, and PWA Standalone:
 * - iOS, Mobile browsers, and PWA Standalone automatically use `signInWithRedirect`
 *   via first-party `/__/auth/*` reverse proxy so WebKit never blocks popups.
 * - Desktop browsers use `signInWithPopup` and automatically fall back to
 *   `signInWithRedirect` if the browser blocks the popup window.
 */
export async function loginWithGoogle(): Promise<User | null> {
  if (!auth || !googleProvider) {
    throw new Error('Firebase Google Auth is not configured.');
  }

  await setPersistence(auth, browserLocalPersistence).catch(() => undefined);

  const { shouldUseRedirectAuth } = getPlatformInfo();

  if (shouldUseRedirectAuth) {
    setRedirectFlag(true);
    try {
      await signInWithRedirect(auth, googleProvider);
      return null;
    } catch (error) {
      setRedirectFlag(false);
      throw error;
    }
  }

  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code ?? '')
        : '';

    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      setRedirectFlag(true);
      try {
        await signInWithRedirect(auth, googleProvider);
        return null;
      } catch (redirectError) {
        setRedirectFlag(false);
        throw redirectError;
      }
    }

    throw error;
  }
}

/**
 * Reads the Firebase OAuth redirect result once on application startup
 * after returning from `accounts.google.com` -> `/__/auth/handler`.
 */
export async function handleGoogleRedirectResult(): Promise<User | null> {
  if (!auth) {
    setRedirectFlag(false);
    return null;
  }

  try {
    const result = await getRedirectResult(auth);
    setRedirectFlag(false);
    return result?.user ?? null;
  } catch (error) {
    setRedirectFlag(false);
    throw error;
  }
}

export async function logoutFirebase(): Promise<void> {
  setRedirectFlag(false);
  if (!auth) return;
  await signOut(auth);
}
