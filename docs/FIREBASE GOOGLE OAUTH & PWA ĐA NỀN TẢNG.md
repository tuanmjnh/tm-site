# TECHNICAL IMPLEMENTATION STANDARD: FIREBASE GOOGLE OAUTH & CROSS-PLATFORM PWA

> **Mandatory instruction for AI Coding Assistants:** This document is the Single Source of Truth for the project. Do **NOT** ask the user to pick an authentication provider. Inspect the existing codebase automatically, read `projectId` from the existing Firebase configuration, and implement the full **Firebase Auth + `/__/auth/*` Reverse Proxy** architecture together with the cross-platform PWA optimizations below.

---

## PART 1: CROSS-PLATFORM HTML META TAGS

Insert the full block below into the `<head>` of the root HTML entry point (`index.html`, `app/layout.tsx`, or `pages/_document.tsx`) so the PWA renders edge-to-edge with the right icons and iOS notch / Dynamic Island support:

```html
<!-- 1. Viewport optimized for PWA & iOS Notch / Dynamic Island -->
<meta
  name="viewport"
  content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"
/>

<!-- 2. Web App Manifest link (Android, Desktop & iOS 16.4+) -->
<link rel="manifest" href="/manifest.json" />
<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
<meta name="theme-color" content="#0f172a" media="(prefers-color-scheme: dark)" />

<!-- 3. Apple iOS / iPadOS PWA meta tags (required because WebKit does not read all manifest.json fields) -->
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
<meta name="apple-mobile-web-app-title" content="[APP_NAME]" />

<!-- 4. Standard iOS icon set (Note: use a solid background, NOT transparent) -->
<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180x180.png" />
<link rel="apple-touch-icon" sizes="152x152" href="/icons/apple-touch-icon-152x152.png" />
<link rel="apple-touch-icon" sizes="167x167" href="/icons/apple-touch-icon-167x167.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon-180x180.png" />

<!-- 5. Standard Desktop favicons -->
<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="/icons/favicon-16x16.png" />
```

---

## PART 2: STANDARD `manifest.json` CONFIGURATION

Create or update `public/manifest.json` with the required structure below to lock the app scope (`scope: "/"`) and prevent iOS from kicking OAuth links out to external Safari:

```json
{
  "name": "[Full Application Name]",
  "short_name": "[Short Name]",
  "description": "[Brief application description]",
  "start_url": "/?source=pwa",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait",
  "background_color": "#ffffff",
  "theme_color": "#ffffff",
  "icons": [
    {
      "src": "/icons/icon-192x192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/icons/icon-maskable-512x512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "maskable"
    }
  ]
}
```

### Icon Checklist for AI:
1. If `public/icons/` is missing any required files, generate valid SVG/PNG placeholders or run a script to create solid-background icons so there are no 404 errors.
2. `apple-touch-icon-180x180.png`: Must use a solid background — do not use transparency.

---

## PART 3: SAFE-AREA CSS & NATIVE PWA FEEL

Add the following CSS rules to the global stylesheet (`globals.css` / `index.css`) so content is never obscured by the notch, Dynamic Island, or Home indicator bar:

```css
:root {
  --sat: env(safe-area-inset-top, 0px);
  --sar: env(safe-area-inset-right, 0px);
  --sab: env(safe-area-inset-bottom, 0px);
  --sal: env(safe-area-inset-left, 0px);
}

/* Disable pull-to-bounce overscroll */
html, body {
  overscroll-behavior-y: none;
  -webkit-tap-highlight-color: transparent;
}

/* Apply to fixed top header */
.pwa-header {
  padding-top: max(12px, env(safe-area-inset-top));
}

/* Apply to bottom navigation bar */
.pwa-bottom-nav {
  padding-bottom: max(12px, env(safe-area-inset-bottom));
}
```

---

## PART 4: FIREBASE GOOGLE AUTH ARCHITECTURE (BYPASSING IOS ITP COOKIE BLOCKING)

### 1. How It Works
* On **Desktop Browsers**: Use `signInWithPopup` for a smooth experience without reloading the page.
* On **iOS / iPadOS / Android / PWA Standalone**: Must use `signInWithRedirect` + `getRedirectResult` (because WebKit blocks `window.open` inside PWAs and Google blocks `iframe`/`popover` flows).
* **Handling Safari iOS 16.1+ ITP**: Safari blocks third-party cookies from `<project-id>.firebaseapp.com`. Therefore, the app **MUST** configure a `/__/auth/*` reverse proxy on its hosting platform and point Firebase SDK's `authDomain` to the app's own domain (`window.location.host`).

### 2. Step 1: Configure Reverse Proxy (Read `projectId` from codebase)
Locate `projectId` in the project's existing Firebase config and create/update the config file matching your hosting platform:

* **Vercel (`vercel.json`):**
  ```json
  {
    "rewrites": [
      {
        "source": "/__/auth/:path*",
        "destination": "https://[FIREBASE_PROJECT_ID].firebaseapp.com/__/auth/:path*"
      }
    ]
  }
  ```
  *(Note: If using a Vite/React Router SPA with a catch-all rewrite `"source": "/(.*)"` -> `"/index.html"`, the `/__/auth/:path*` rule **MUST be placed above** the SPA fallback rule.)*

* **Next.js (`next.config.js` or `next.config.mjs`):**
  ```javascript
  async rewrites() {
    return [
      {
        source: '/__/auth/:path*',
        destination: 'https://[FIREBASE_PROJECT_ID].firebaseapp.com/__/auth/:path*',
      },
    ];
  }
  ```

### 3. Step 2: Dynamic `authDomain` in Firebase Init (`firebase.ts`)
Instead of hardcoding `authDomain: "[PROJECT_ID].firebaseapp.com"`, resolve it to the current host in the browser (keeping the configured default on `localhost` unless proxied):

```typescript
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const defaultAuthDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN;

// In production (Vercel/Custom Domain), point authDomain to the current domain
// so requests go through the /__/auth/* reverse proxy and bypass iOS Safari ITP cookie blocking.
const resolvedAuthDomain =
  typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? window.location.host
    : defaultAuthDomain;

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: resolvedAuthDomain,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID || process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
```

### 4. Step 3: Platform Detection Utility (`utils/platform.ts`)

```typescript
export interface PlatformInfo {
  isIOS: boolean;
  isAndroid: boolean;
  isMobile: boolean;
  isStandalone: boolean;
  shouldUseRedirectAuth: boolean;
}

export function getPlatformInfo(): PlatformInfo {
  if (typeof window === 'undefined') {
    return {
      isIOS: false,
      isAndroid: false,
      isMobile: false,
      isStandalone: false,
      shouldUseRedirectAuth: false,
    };
  }

  const ua = window.navigator.userAgent || '';

  // Detect iOS (including iPadOS 13+ reporting MacIntel)
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || /Mobi|Android/i.test(ua);

  // Detect whether the app is running as an installed Home Screen PWA
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true ||
    document.referrer.includes('android-app://');

  // Always use Redirect on iOS, standalone PWA, or mobile devices
  const shouldUseRedirectAuth = isIOS || isStandalone || isMobile;

  return {
    isIOS,
    isAndroid,
    isMobile,
    isStandalone,
    shouldUseRedirectAuth,
  };
}
```

### 5. Step 4: Sign-In & Redirect Result Service (`services/auth.ts`)

```typescript
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  User,
} from 'firebase/auth';
import { auth } from '../firebase'; // Adjust path to match the project structure
import { getPlatformInfo } from '../utils/platform';

const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

/**
 * Trigger Google Sign-In:
 * - Automatically uses Redirect on iOS, Mobile, and Standalone PWA.
 * - Automatically uses Popup on Desktop Browsers.
 */
export async function loginWithGoogle(): Promise<User | null> {
  const { shouldUseRedirectAuth } = getPlatformInfo();

  if (shouldUseRedirectAuth) {
    sessionStorage.setItem('google_auth_redirecting', 'true');
    await signInWithRedirect(auth, provider);
    return null;
  } else {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  }
}

/**
 * MUST be called once when the app mounts (in App/RootLayout useEffect)
 * to retrieve the User after Google Redirect returns to the app.
 */
export async function handleGoogleRedirectResult(): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth);
    sessionStorage.removeItem('google_auth_redirecting');
    return result?.user || null;
  } catch (error) {
    sessionStorage.removeItem('google_auth_redirecting');
    console.error('[Firebase Auth] Error handling Google Redirect result:', error);
    throw error;
  }
}

export function isRedirectingAuth(): boolean {
  if (typeof window === 'undefined') return false;
  return sessionStorage.getItem('google_auth_redirecting') === 'true';
}
```

---

## PART 5: SERVICE WORKER & SMART PWA INSTALL PROMPT

### 1. Service Worker Rule (`sw.js`)
* **NEVER** cache `/__/auth/*` or `accounts.google.com`. Always pass these requests straight to the network (`NetworkOnly`) to avoid stale or broken OAuth session state.

### 2. OS-Aware PWA Install UI
* **Android / Desktop:** Listen for `beforeinstallprompt` and display an **"Install App"** button.
* **iOS (Safari / Chrome on iOS):** When `isIOS === true && isStandalone === false`, show a 2-step guide:
  1. Tap the **Share** icon in the browser toolbar.
  2. Choose **Add to Home Screen**.

---

## PART 6: FINAL USER CHECKLIST (AFTER IMPLEMENTATION)

Once code changes are complete, remind the user to perform two console configuration steps to activate OAuth:
1. **Firebase Console:** Go to **Authentication -> Settings -> Authorized domains** -> Click **Add domain** and add the deployed app domain (e.g., `your-app.vercel.app`).
2. **Google Cloud Console (same Firebase project):** Go to **APIs & Services -> Credentials -> OAuth 2.0 Client IDs (Web client)** -> Add `https://your-app.vercel.app/__/auth/handler` under **Authorized redirect URIs**.