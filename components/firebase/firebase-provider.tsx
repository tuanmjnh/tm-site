'use client';

import * as React from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { toast } from 'sonner';
import {
  auth,
  db,
  handleFirestoreError,
  isGoogleOAuthConfigured,
  OperationType,
  testFirestoreConnection,
  type StorefrontAuthUser,
} from '@/lib/firebase/client';
import {
  handleGoogleRedirectResult,
  isRedirectingAuth,
  loginWithGoogle,
  logoutFirebase,
} from '@/lib/firebase/auth-service';
import { getPlatformInfo, type PlatformInfo } from '@/lib/utils/platform';
import {
  useAppearance,
  type AccentPreset,
  type DensityPreset,
  type RadiusPreset,
  type SurfacePreset,
} from '@/components/site/appearance-provider';
import { useLocale } from '@/components/i18n/locale-provider';

export interface CustomerProfile {
  uid: string;
  displayName: string;
  email: string;
  photoUrl: string;
  phone: string;
  address: string;
  city: string;
  accent: AccentPreset;
  surface: SurfacePreset;
  radius: RadiusPreset;
  density: DensityPreset;
  locale: 'vi' | 'en';
}

interface AuthContextValue {
  user: StorefrontAuthUser | null;
  profile: CustomerProfile | null;
  authReady: boolean;
  signingIn: boolean;
  isRedirecting: boolean;
  oauthConfigured: boolean;
  platform: PlatformInfo;
  signInWithGoogle: () => Promise<boolean>;
  signOut: () => Promise<void>;
  updateShippingProfile: (data: {
    displayName: string;
    phone: string;
    address: string;
    city: string;
  }) => Promise<void>;
  syncAppearancePreferences: (prefs: {
    accent: AccentPreset;
    surface: SurfacePreset;
    radius: RadiusPreset;
    density: DensityPreset;
    locale: 'vi' | 'en';
  }) => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

const PROFILE_STORAGE_KEY = 'tm-site-customer-profile-v1';
const BFF_OAUTH_ENABLED =
  process.env.NEXT_PUBLIC_TM_GOOGLE_OAUTH_ENABLED === 'true';

interface BffCustomerPayload {
  customerCode: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  address: string;
  city: string;
  segment?: string;
  loyaltyPoints?: number;
}

function formatBffErrorMessage(code: string, locale: 'vi' | 'en'): string {
  switch (code) {
    case 'account_suspended':
      return locale === 'en'
        ? 'Your account has been suspended. Please contact support.'
        : 'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ hỗ trợ.';
    case 'role_forbidden':
      return locale === 'en'
        ? 'This email belongs to an internal account and cannot sign in to the storefront.'
        : 'Email này thuộc tài khoản quản trị nội bộ, không thể đăng nhập qua storefront.';
    case 'google_oauth_cancelled':
      return locale === 'en'
        ? 'Google sign-in was cancelled.'
        : 'Bạn đã hủy đăng nhập Google.';
    case 'google_oauth_not_configured':
      return locale === 'en'
        ? 'Google Sign-In is not configured yet.'
        : 'Chức năng đăng nhập Google chưa được cấu hình.';
    default:
      return locale === 'en'
        ? 'Could not complete Google Sign-In. Please try again.'
        : 'Chưa thể hoàn tất đăng nhập Google. Vui lòng thử lại.';
  }
}

const SERVER_PLATFORM: PlatformInfo = {
  isIOS: false,
  isAndroid: false,
  isMobile: false,
  isStandalone: false,
  shouldUseRedirectAuth: false,
};

let cachedPlatformSnapshot: PlatformInfo | null = null;
function getCachedPlatformSnapshot(): PlatformInfo {
  if (typeof window === 'undefined') return SERVER_PLATFORM;
  if (!cachedPlatformSnapshot) {
    cachedPlatformSnapshot = getPlatformInfo();
  }
  return cachedPlatformSnapshot;
}

function subscribePlatform(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(display-mode: standalone)');
  const onChange = () => {
    cachedPlatformSnapshot = getPlatformInfo();
    callback();
  };
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function sanitizeStr(val: string | null | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

function toStorefrontAuthUser(fbUser: User | null): StorefrontAuthUser | null {
  if (!fbUser) return null;
  return {
    uid: fbUser.uid,
    displayName: fbUser.displayName,
    email: fbUser.email,
    photoURL: fbUser.photoURL,
    emailVerified: fbUser.emailVerified,
  };
}

function buildDefaultProfile(
  fbUser: StorefrontAuthUser,
  appearance: {
    accent: AccentPreset;
    surface: SurfacePreset;
    radius: RadiusPreset;
    density: DensityPreset;
  },
  locale: 'vi' | 'en'
): CustomerProfile {
  return {
    uid: sanitizeStr(fbUser.uid, 128),
    displayName: sanitizeStr(
      fbUser.displayName || fbUser.email?.split('@')[0] || 'Customer',
      120
    ),
    email: sanitizeStr(fbUser.email, 160),
    photoUrl: sanitizeStr(fbUser.photoURL, 500),
    phone: '',
    address: '',
    city: '',
    accent: appearance.accent,
    surface: appearance.surface,
    radius: appearance.radius,
    density: appearance.density,
    locale,
  };
}

function formatAuthErrorMessage(error: unknown, locale: 'vi' | 'en'): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return locale === 'en'
      ? 'Google sign-in was cancelled.'
      : 'Bạn đã đóng cửa sổ đăng nhập Google.';
  }
  if (code === 'auth/unauthorized-domain') {
    const host =
      typeof window !== 'undefined' ? window.location.host : 'current domain';
    return locale === 'en'
      ? `Domain "${host}" is not yet added to Firebase Authorized domains or Google OAuth Redirect URIs.`
      : `Tên miền "${host}" chưa được thêm vào Authorized domains trên Firebase Console / Google Cloud OAuth.`;
  }
  if (code === 'auth/popup-blocked') {
    return locale === 'en'
      ? 'Popup was blocked by the browser. Switching to full-page Google redirect...'
      : 'Trình duyệt đã chặn popup, hệ thống đang chuyển sang đăng nhập toàn trang...';
  }
  if (code === 'auth/network-request-failed') {
    return locale === 'en'
      ? 'Network error while connecting to Google.'
      : 'Lỗi kết nối mạng khi xác thực Google.';
  }
  return locale === 'en'
    ? 'Could not complete Google Sign-In. Please try again.'
    : 'Chưa thể hoàn tất đăng nhập Google. Vui lòng thử lại.';
}

export function FirebaseAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = React.useState<StorefrontAuthUser | null>(null);
  const [profile, setProfile] = React.useState<CustomerProfile | null>(null);
  const [authReady, setAuthReady] = React.useState(
    !BFF_OAUTH_ENABLED && !auth
  );
  const [signingIn, setSigningIn] = React.useState(false);
  const [redirectResolved, setRedirectResolved] = React.useState(false);
  const authModeRef = React.useRef<'bff' | 'firebase' | null>(null);
  const { settings } = useAppearance();
  const { locale } = useLocale();

  const platform = React.useSyncExternalStore(
    subscribePlatform,
    getCachedPlatformSnapshot,
    () => SERVER_PLATFORM
  );

  const initialRedirectFlag = React.useSyncExternalStore(
    () => () => {},
    isRedirectingAuth,
    () => false
  );
  const isRedirecting = initialRedirectFlag && !redirectResolved;

  const settingsRef = React.useRef(settings);
  const localeRef = React.useRef(locale);
  const redirectCheckedRef = React.useRef(false);

  React.useEffect(() => {
    settingsRef.current = settings;
    localeRef.current = locale;
  }, [settings, locale]);

  React.useEffect(() => {
    void testFirestoreConnection();
  }, []);

  React.useEffect(() => {
    if (redirectCheckedRef.current) return;
    redirectCheckedRef.current = true;

    const wasRedirecting = isRedirectingAuth();
    void handleGoogleRedirectResult()
      .then((redirectUser) => {
        setRedirectResolved(true);
        if (redirectUser && wasRedirecting) {
          toast.success(
            localeRef.current === 'en'
              ? `Signed in as ${redirectUser.displayName || redirectUser.email}`
              : `Đăng nhập thành công: ${redirectUser.displayName || redirectUser.email}`
          );
        }
      })
      .catch((error) => {
        setRedirectResolved(true);
        toast.error(formatAuthErrorMessage(error, localeRef.current));
      });
  }, []);

  React.useEffect(() => {
    if (!BFF_OAUTH_ENABLED) return;
    let active = true;

    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('error');
    if (oauthError) {
      toast.error(formatBffErrorMessage(oauthError, localeRef.current));
      params.delete('error');
      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    fetch('/api/v1/auth/me', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as {
          authenticated?: boolean;
          customer?: BffCustomerPayload | null;
        };
      })
      .then((data) => {
        if (!active) return;
        if (data?.authenticated && data.customer) {
          const c = data.customer;
          authModeRef.current = 'bff';
          setUser({
            uid: c.customerCode,
            displayName: c.name,
            email: c.email,
            photoURL: c.avatar || null,
            emailVerified: true,
          });
          const nextProfile: CustomerProfile = {
            uid: c.customerCode,
            displayName: c.name,
            email: c.email,
            photoUrl: c.avatar || '',
            phone: c.phone || '',
            address: c.address || '',
            city: c.city || '',
            accent: settingsRef.current.accent,
            surface: settingsRef.current.surface,
            radius: settingsRef.current.radius,
            density: settingsRef.current.density,
            locale: localeRef.current,
          };
          setProfile(nextProfile);
          try {
            localStorage.setItem(
              PROFILE_STORAGE_KEY,
              JSON.stringify(nextProfile)
            );
          } catch {
            // ignore storage errors
          }
        }
        setAuthReady(true);
      })
      .catch(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    if (BFF_OAUTH_ENABLED || !auth) {
      return;
    }

    let active = true;
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      const mapped = toStorefrontAuthUser(fbUser);
      setUser(mapped);

      if (!mapped) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const fallbackProfile = buildDefaultProfile(
        mapped,
        settingsRef.current,
        localeRef.current
      );

      // Gate Firestore PII writes on verified email to match firestore.rules
      if (!mapped.emailVerified || !mapped.email || !db) {
        setProfile(fallbackProfile);
        setAuthReady(true);
        return;
      }

      const userPath = `users/${mapped.uid}`;
      try {
        const userRef = doc(db, 'users', mapped.uid);
        let snap;
        try {
          snap = await getDoc(userRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, userPath);
        }

        if (!active) return;

        if (snap.exists()) {
          const data = snap.data() as Partial<CustomerProfile>;
          const loaded: CustomerProfile = {
            ...fallbackProfile,
            displayName: sanitizeStr(data.displayName, 120) || fallbackProfile.displayName,
            email: sanitizeStr(data.email, 160) || fallbackProfile.email,
            photoUrl: sanitizeStr(data.photoUrl, 500) || fallbackProfile.photoUrl,
            phone: sanitizeStr(data.phone, 30),
            address: sanitizeStr(data.address, 240),
            city: sanitizeStr(data.city, 80),
            accent: data.accent ?? fallbackProfile.accent,
            surface: data.surface ?? fallbackProfile.surface,
            radius: data.radius ?? fallbackProfile.radius,
            density: data.density ?? fallbackProfile.density,
            locale: data.locale ?? fallbackProfile.locale,
          };
          setProfile(loaded);
          try {
            localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(loaded));
          } catch {
            // ignore storage errors
          }
        } else {
          try {
            await setDoc(userRef, {
              ...fallbackProfile,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, userPath);
          }
          if (!active) return;
          setProfile(fallbackProfile);
          try {
            localStorage.setItem(
              PROFILE_STORAGE_KEY,
              JSON.stringify(fallbackProfile)
            );
          } catch {
            // ignore storage errors
          }
        }
      } catch {
        // Keep local fallback profile operational if offline or permission blocked
        if (active) {
          setProfile(fallbackProfile);
        }
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const signInWithGoogle = React.useCallback(async () => {
    if (BFF_OAUTH_ENABLED) {
      setSigningIn(true);
      const nextPath =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : '/account';
      // Full browser navigation is required to initiate the server-side OAuth redirect flow.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/api/v1/auth/google/start?next=${encodeURIComponent(nextPath)}`;
      return true;
    }

    if (!isGoogleOAuthConfigured) {
      toast.info(
        localeRef.current === 'en'
          ? 'Firebase Google Sign-In is not configured yet.'
          : 'Chức năng đăng nhập Google chưa được cấu hình.'
      );
      return false;
    }

    setSigningIn(true);
    try {
      const signedUser = await loginWithGoogle();
      if (signedUser) {
        toast.success(
          localeRef.current === 'en'
            ? `Welcome, ${signedUser.displayName || signedUser.email}`
            : `Xin chào, ${signedUser.displayName || signedUser.email}`
        );
      }
      return true;
    } catch (error) {
      toast.error(formatAuthErrorMessage(error, localeRef.current));
      return false;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = React.useCallback(async () => {
    if (authModeRef.current === 'bff' || BFF_OAUTH_ENABLED) {
      await fetch('/api/v1/auth/logout', { method: 'POST' }).catch(
        () => undefined
      );
      authModeRef.current = null;
    } else {
      await logoutFirebase().catch(() => undefined);
    }
    setUser(null);
    setProfile(null);
    try {
      localStorage.removeItem(PROFILE_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    toast.success(
      localeRef.current === 'en' ? 'Signed out.' : 'Đã đăng xuất.'
    );
  }, []);

  const updateShippingProfile = React.useCallback(
    async (data: {
      displayName: string;
      phone: string;
      address: string;
      city: string;
    }) => {
      if (!user) return;
      const clean = {
        displayName: sanitizeStr(
          data.displayName || user.displayName || 'Customer',
          120
        ),
        phone: sanitizeStr(data.phone, 30),
        address: sanitizeStr(data.address, 240),
        city: sanitizeStr(data.city, 80),
      };

      setProfile((prev) => {
        const next = prev ? { ...prev, ...clean } : prev;
        if (next) {
          try {
            localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
        }
        return next;
      });

      if (authModeRef.current === 'bff') {
        const res = await fetch('/api/v1/auth/profile', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: clean.displayName,
            phone: clean.phone,
            address: clean.address,
            city: clean.city,
          }),
        });
        if (!res.ok) {
          throw new Error('Failed to update customer profile');
        }
        return;
      }

      if (user.emailVerified && db) {
        const path = `users/${user.uid}`;
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            ...clean,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user]
  );

  const syncAppearancePreferences = React.useCallback(
    async (prefs: {
      accent: AccentPreset;
      surface: SurfacePreset;
      radius: RadiusPreset;
      density: DensityPreset;
      locale: 'vi' | 'en';
    }) => {
      if (!user) return;
      setProfile((prev) => (prev ? { ...prev, ...prefs } : prev));
      if (authModeRef.current === 'bff') {
        return;
      }

      if (user.emailVerified && db) {
        const path = `users/${user.uid}`;
        try {
          await updateDoc(doc(db, 'users', user.uid), {
            ...prefs,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, path);
        }
      }
    },
    [user]
  );

  const value = React.useMemo(
    () => ({
      user,
      profile,
      authReady,
      signingIn,
      isRedirecting,
      oauthConfigured: BFF_OAUTH_ENABLED || isGoogleOAuthConfigured,
      platform,
      signInWithGoogle,
      signOut,
      updateShippingProfile,
      syncAppearancePreferences,
    }),
    [
      user,
      profile,
      authReady,
      signingIn,
      isRedirecting,
      platform,
      signInWithGoogle,
      signOut,
      updateShippingProfile,
      syncAppearancePreferences,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useFirebaseAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext);
  if (!ctx) {
    throw new Error('useFirebaseAuth must be used within FirebaseAuthProvider');
  }
  return ctx;
}
