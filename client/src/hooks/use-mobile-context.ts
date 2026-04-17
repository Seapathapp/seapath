/**
 * Detects whether the app is running inside an iOS/Android native wrapper or as a PWA.
 *
 * Detection strategy:
 * 1. Standalone PWA mode (navigator.standalone or display-mode: standalone)
 * 2. iOS user-agent heuristic
 * 3. Query param or cookie set by native wrapper: ?nativeApp=1 or cookie nativeApp=1
 */

import { useMemo } from "react";

interface NavigatorWithStandalone extends Navigator {
  readonly standalone?: boolean;
}

interface WindowWithLegacyIE extends Window {
  readonly MSStream?: unknown;
}

function detectMobileContext(): boolean {
  if (typeof window === "undefined") return false;

  const ua = navigator.userAgent;
  const nav = navigator as NavigatorWithStandalone;
  const win = window as WindowWithLegacyIE;

  const isStandalone =
    nav.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches;

  if (isStandalone) return true;

  const searchParams = new URLSearchParams(window.location.search);
  if (searchParams.get("nativeApp") === "1") return true;

  const cookies = document.cookie.split(";").map((c) => c.trim());
  if (cookies.some((c) => c.startsWith("nativeApp=1"))) return true;

  const isIOS = /iPad|iPhone|iPod/.test(ua) && !win.MSStream;
  const isAndroid = /Android/.test(ua);

  return isIOS || isAndroid;
}

export function useIsMobileContext(): boolean {
  return useMemo(() => detectMobileContext(), []);
}
