'use client';

import * as React from 'react';
import { toast } from 'sonner';
import {
  isGoogleOAuthConfigured,
  type StorefrontAuthUser,
} from '@/lib/firebase/client';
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
  oauthConfigured: boolean;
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

function sanitizeStr(val: string | null | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function FirebaseAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = React.useState<StorefrontAuthUser | null>(null);
  const [profile, setProfile] = React.useState<CustomerProfile | null>(null);
  const [authReady] = React.useState(true);
  const [signingIn, setSigningIn] = React.useState(false);
  const { settings } = useAppearance();
  const { locale } = useLocale();

  const settingsRef = React.useRef(settings);
  const localeRef = React.useRef(locale);
  React.useEffect(() => {
    settingsRef.current = settings;
    localeRef.current = locale;
  }, [settings, locale]);

  const signInWithGoogle = React.useCallback(async () => {
    if (!isGoogleOAuthConfigured) {
      toast.info(
        localeRef.current === 'en'
          ? 'Google Sign-In connects to TM-Admin OAuth Exchange (Phase 4). You can still shop, save cart locally, and track orders via Guest Order Lookup.'
          : 'Đăng nhập Google sẽ đồng bộ trực tiếp với TM-Admin OAuth Exchange (Phase 4). Hiện tại bạn vẫn có thể mua sắm, lưu giỏ hàng và tra cứu đơn hàng không cần đăng nhập.'
      );
      return false;
    }

    setSigningIn(true);
    try {
      window.location.href = '/api/auth/signin/google';
      return true;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = React.useCallback(async () => {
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
    },
    [user]
  );

  const value = React.useMemo(
    () => ({
      user,
      profile,
      authReady,
      signingIn,
      oauthConfigured: isGoogleOAuthConfigured,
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
