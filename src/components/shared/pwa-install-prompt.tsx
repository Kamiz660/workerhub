"use client";

import { useState, useEffect, useRef } from "react";
import { Smartphone, X, Share } from "lucide-react";
import { useLanguage } from "@/context/language-context";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const STORAGE_VISIT_COUNT_KEY = "workerhub_visit_count";
const SESSION_COUNTED_KEY = "workerhub_session_counted";
const STORAGE_DISMISSED_AT_KEY = "workerhub_pwa_dismissed_at";
const STORAGE_INSTALLED_KEY = "workerhub_pwa_installed";

const ACTIVE_BROWSE_THRESHOLD_SEC = 25;
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

type BrowserSupport = "none" | "chromium" | "ios-safari";

function isInAppBrowser(ua: string): boolean {
  return /FBAN|FBAV|Instagram|Line\/|Twitter|Snapchat/i.test(ua);
}

function isIosSafariBrowser(ua: string): boolean {
  const isIosDevice =
    /iphone|ipad|ipod/i.test(ua) ||
    (typeof navigator !== "undefined" &&
      navigator.platform === "MacIntel" &&
      navigator.maxTouchPoints > 1);
  if (!isIosDevice) return false;
  const isSafari = /safari/i.test(ua);
  const isThirdPartyIosBrowser = /crios|fxios|edgios|opios|duckduckgo/i.test(ua);
  return isSafari && !isThirdPartyIosBrowser;
}

function isAlreadyInstalled(): boolean {
  if (typeof window === "undefined") return false;
  const isStandaloneMedia =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(display-mode: standalone)").matches;
  const isIosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isStandaloneMedia || isIosStandalone;
}

/**
 * Subtle inline "Add to Home Screen" option shown only after visitors have
 * browsed ~25s in foreground or returned on a 2nd+ visit, and only on browsers
 * that genuinely support Home Screen installation (Android Chromium or iOS Safari).
 * Hidden inside Instagram/Facebook in-app browsers where OS install is blocked.
 */
export function PwaInstallPrompt() {
  const { t } = useLanguage();
  const [support, setSupport] = useState<BrowserSupport>("none");
  const [isEligible, setIsEligible] = useState(false);
  const [isDismissed, setIsDismissed] = useState(true);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let active = true;
    let browseTimer: ReturnType<typeof setInterval> | null = null;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      deferredPromptRef.current = e as BeforeInstallPromptEvent;
      setSupport("chromium");
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setIsDismissed(true);
      try {
        localStorage.setItem(STORAGE_INSTALLED_KEY, "1");
      } catch {
        // Ignore storage error
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    Promise.resolve().then(() => {
      if (!active) return;

      const ua = window.navigator.userAgent || "";
      if (isInAppBrowser(ua) || isAlreadyInstalled()) {
        return;
      }

      try {
        if (localStorage.getItem(STORAGE_INSTALLED_KEY) === "1") {
          return;
        }

        const dismissedRaw = localStorage.getItem(STORAGE_DISMISSED_AT_KEY);
        if (dismissedRaw) {
          const dismissedAt = Number(dismissedRaw);
          if (Number.isFinite(dismissedAt) && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS) {
            return;
          }
        }
      } catch {
        // Ignore storage errors in restricted privacy modes
      }

      setIsDismissed(false);

      if (isIosSafariBrowser(ua)) {
        setSupport("ios-safari");
      }

      // Track visit count once per browser session
      let visitCount = 1;
      try {
        const currentCount = Number(localStorage.getItem(STORAGE_VISIT_COUNT_KEY) || "0");
        if (!sessionStorage.getItem(SESSION_COUNTED_KEY)) {
          visitCount = (Number.isFinite(currentCount) ? currentCount : 0) + 1;
          localStorage.setItem(STORAGE_VISIT_COUNT_KEY, String(visitCount));
          sessionStorage.setItem(SESSION_COUNTED_KEY, "1");
        } else {
          visitCount = Number.isFinite(currentCount) && currentCount > 0 ? currentCount : 1;
        }
      } catch {
        visitCount = 1;
      }

      if (visitCount >= 2) {
        setIsEligible(true);
      } else {
        let activeSeconds = 0;
        browseTimer = setInterval(() => {
          if (document.visibilityState === "visible") {
            activeSeconds += 1;
            if (activeSeconds >= ACTIVE_BROWSE_THRESHOLD_SEC) {
              setIsEligible(true);
              if (browseTimer) {
                clearInterval(browseTimer);
                browseTimer = null;
              }
            }
          }
        }, 1000);
      }
    });

    return () => {
      active = false;
      if (browseTimer) clearInterval(browseTimer);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setIsDismissed(true);
    try {
      localStorage.setItem(STORAGE_DISMISSED_AT_KEY, String(Date.now()));
    } catch {
      // Ignore storage error
    }
  };

  const handleInstallClick = async () => {
    const promptEvent = deferredPromptRef.current;
    if (!promptEvent) return;

    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      deferredPromptRef.current = null;
      if (outcome === "accepted") {
        setIsDismissed(true);
        try {
          localStorage.setItem(STORAGE_INSTALLED_KEY, "1");
        } catch {
          // Ignore storage error
        }
      } else {
        handleDismiss();
      }
    } catch {
      handleDismiss();
    }
  };

  if (isDismissed || !isEligible || support === "none") {
    return null;
  }

  return (
    <div
      className="mt-2.5 bg-white border border-slate-200/80 rounded-xl px-3.5 py-2.5 shadow-2xs transition-all duration-300 animate-in fade-in slide-in-from-bottom-1"
      data-testid="pwa-install-option"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-blue-50 text-primary flex items-center justify-center shrink-0 border border-primary/15">
            <Smartphone className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800 truncate leading-relaxed">
              {t("pwa.title")}
            </p>
            <p className="text-[11px] text-slate-500 truncate leading-relaxed">
              {t("pwa.subtitle")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {support === "chromium" ? (
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/15 text-primary text-xs font-bold transition-colors cursor-pointer active:scale-95"
            >
              {t("pwa.addBtn")}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowIosGuide((prev) => !prev)}
              aria-expanded={showIosGuide}
              className="px-2.5 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/15 text-primary text-xs font-bold transition-colors cursor-pointer active:scale-95"
            >
              {t("pwa.iosHowBtn")}
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={t("pwa.dismissAriaLabel")}
            className="p-1 text-slate-400 hover:text-slate-600 rounded-lg transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {support === "ios-safari" && showIosGuide && (
        <div className="mt-2 pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-600 leading-relaxed">
          <Share className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>{t("pwa.iosGuide")}</span>
        </div>
      )}
    </div>
  );
}
