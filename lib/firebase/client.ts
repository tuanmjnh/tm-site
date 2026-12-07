'use client';

/**
 * Auth client configuration boundary aligned with `docs/GOOGLE_AUTH_AND_ADMIN_GOVERNANCE.md`.
 * Customer identities and orders are governed centrally by TM-Admin MongoDB
 * via Auth.js (Google OAuth) + TM-Admin BFF exchange — no client-side Firestore SDK is loaded.
 */

export interface StorefrontAuthUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
}

export const isGoogleOAuthConfigured = Boolean(
  process.env.NEXT_PUBLIC_TM_GOOGLE_OAUTH_ENABLED === 'true'
);
