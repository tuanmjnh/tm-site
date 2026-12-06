'use client';

import * as React from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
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
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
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
  user: User | null;
  profile: CustomerProfile | null;
  authReady: boolean;
  signingIn: boolean;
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

function sanitizeStr(val: string | null | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function FirebaseAuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = React.useState<User | null>(null);
  const [profile, setProfile] = React.useState<CustomerProfile | null>(null);
  const [authReady, setAuthReady] = React.useState(false);
  const [signingIn, setSigningIn] = React.useState(false);
  const { settings, hydrateSettings } = useAppearance();
  const { locale, setLocale } = useLocale();

  const settingsRef = React.useRef(settings);
  const localeRef = React.useRef(locale);
  React.useEffect(() => {
    settingsRef.current = settings;
    localeRef.current = locale;
  }, [settings, locale]);

  React.useEffect(() => {
    void testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }

      const path = `users/${nextUser.uid}`;
      try {
        const ref = doc(db, 'users', nextUser.uid);
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data() as Partial<CustomerProfile>;
          const loaded: CustomerProfile = {
            uid: nextUser.uid,
            displayName: sanitizeStr(
              data.displayName || nextUser.displayName || 'Customer',
              120
            ),
            email: sanitizeStr(data.email || nextUser.email || '', 160),
            photoUrl: sanitizeStr(data.photoUrl || nextUser.photoURL || '', 500),
            phone: sanitizeStr(data.phone, 30),
            address: sanitizeStr(data.address, 240),
            city: sanitizeStr(data.city, 80),
            accent: data.accent ?? settingsRef.current.accent,
            surface: data.surface ?? settingsRef.current.surface,
            radius: data.radius ?? settingsRef.current.radius,
            density: data.density ?? settingsRef.current.density,
            locale: data.locale === 'en' ? 'en' : 'vi',
          };
          setProfile(loaded);
          hydrateSettings({
            accent: loaded.accent,
            surface: loaded.surface,
            radius: loaded.radius,
            density: loaded.density,
          });
          if (loaded.locale !== localeRef.current) {
            setLocale(loaded.locale);
          }
        } else {
          const initial: CustomerProfile = {
            uid: nextUser.uid,
            displayName: sanitizeStr(nextUser.displayName || 'Customer', 120),
            email: sanitizeStr(nextUser.email || 'user@example.com', 160),
            photoUrl: sanitizeStr(nextUser.photoURL, 500),
            phone: '',
            address: '',
            city: '',
            accent: settingsRef.current.accent,
            surface: settingsRef.current.surface,
            radius: settingsRef.current.radius,
            density: settingsRef.current.density,
            locale: localeRef.current,
          };
          await setDoc(ref, {
            ...initial,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setProfile(initial);
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, path);
        } catch {
          // Keep user authenticated in UI even if Firestore rules are still deploying
          setProfile({
            uid: nextUser.uid,
            displayName: sanitizeStr(nextUser.displayName || 'Customer', 120),
            email: sanitizeStr(nextUser.email || '', 160),
            photoUrl: sanitizeStr(nextUser.photoURL, 500),
            phone: '',
            address: '',
            city: '',
            accent: settingsRef.current.accent,
            surface: settingsRef.current.surface,
            radius: settingsRef.current.radius,
            density: settingsRef.current.density,
            locale: localeRef.current,
          });
        }
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [hydrateSettings, setLocale]);

  const signInWithGoogle = React.useCallback(async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      toast.success(
        localeRef.current === 'en'
          ? 'Signed in with Google successfully.'
          : 'Đăng nhập Google thành công.'
      );
      return true;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code !== 'auth/popup-closed-by-user') {
        toast.error(
          localeRef.current === 'en'
            ? 'Could not sign in with Google. Please allow popups and try again.'
            : 'Không thể đăng nhập Google. Vui lòng cho phép cửa sổ bật lên và thử lại.'
        );
      }
      return false;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOut = React.useCallback(async () => {
    await firebaseSignOut(auth);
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
        displayName: sanitizeStr(data.displayName || user.displayName || 'Customer', 120),
        phone: sanitizeStr(data.phone, 30),
        address: sanitizeStr(data.address, 240),
        city: sanitizeStr(data.city, 80),
      };
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          ...clean,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, ...clean } : prev));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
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
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          accent: prefs.accent,
          surface: prefs.surface,
          radius: prefs.radius,
          density: prefs.density,
          locale: prefs.locale,
          updatedAt: serverTimestamp(),
        });
        setProfile((prev) => (prev ? { ...prev, ...prefs } : prev));
      } catch {
        // Non-blocking background preference sync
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
