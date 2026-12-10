import type { Language } from "@/context/language-context";

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

const SHARE_TITLE = "WorkerHub - Local Workers Directory";
export const DEFAULT_SHARE_URL = "https://workerhub.kazeren.com";

/** Localized pre-filled share copy used for both WhatsApp and Web Share. */
export function getShareText(language: Language): string {
  return language === "ml"
    ? "കൂത്താട്ടുകുളത്തെ വിശ്വസ്തരായ ഇലക്ട്രീഷ്യൻ, പ്ലംബർ തുടങ്ങിയ തൊഴിലാളികളെ നേരിട്ട് വിളിക്കാം (100% സൗജന്യം):"
    : "Find verified local electricians & plumbers in Koothattukulam with direct calling (100% free):";
}

/** Resolve the canonical root URL safely across SSR and client contexts. */
export function getShareUrl(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin;
  }
  return DEFAULT_SHARE_URL;
}

/** Build a WhatsApp deep link without recipient so user can pick self or a group. */
export function getWhatsAppShareUrl(language: Language, url?: string): string {
  const targetUrl = url || getShareUrl();
  const message = `${getShareText(language)} ${targetUrl}`;
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

function isAbortError(err: unknown): boolean {
  return Boolean(
    err &&
      typeof err === "object" &&
      "name" in err &&
      (err as { name: unknown }).name === "AbortError"
  );
}

/**
 * Trigger the native Web Share sheet when supported.
 * Falls back to clipboard copy only when Web Share is unavailable or fails
 * for technical reasons; deliberate user cancellation returns "cancelled"
 * without modifying the clipboard.
 */
export async function shareWorkerHub(
  language: Language,
  url?: string
): Promise<ShareOutcome> {
  const targetUrl = url || getShareUrl();
  const text = getShareText(language);

  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: SHARE_TITLE,
        text,
        url: targetUrl,
      });
      return "shared";
    } catch (err) {
      if (isAbortError(err)) {
        return "cancelled";
      }
      // Non-abort failure falls through to clipboard fallback
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(targetUrl);
      return "copied";
    } catch {
      return "failed";
    }
  }

  return "failed";
}
