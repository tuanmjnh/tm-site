export interface PlatformInfo {
  isIOS: boolean;
  isAndroid: boolean;
  isMobile: boolean;
  isStandalone: boolean;
  shouldUseRedirectAuth: boolean;
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

/**
 * Detects device OS, mobile viewport, and PWA standalone runtime.
 * Redirect auth is mandatory on iOS, mobile browsers, and PWA standalone
 * because WebKit blocks popup windows (`window.open`) inside standalone PWAs
 * and Safari blocks cross-site OAuth cookies under ITP.
 */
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
  const nav = window.navigator as NavigatorWithStandalone;

  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);

  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || /Mobi|Android/i.test(ua);

  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true ||
    document.referrer.includes('android-app://');

  const shouldUseRedirectAuth = isIOS || isStandalone || isMobile;

  return {
    isIOS,
    isAndroid,
    isMobile,
    isStandalone,
    shouldUseRedirectAuth,
  };
}
