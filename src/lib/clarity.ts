export type ClarityEventName =
  | "worker_clicked"
  | "contact_phone"
  | "contact_whatsapp";

export type ClaritySurface = "worker_card" | "worker_profile";

export interface ClarityInteractionContext {
  workerId: string;
  workerName: string;
  surface: ClaritySurface;
}

declare global {
  interface Window {
    clarity?: (...args: unknown[]) => void;
  }
}

const SESSION_TAGS_STORAGE_KEY = "wh_clarity_tags_v1";
const MAX_ARRAY_VALUES = 25;
const memoryTagStore = new Map<string, string[]>();

/**
 * Strips emails, phone-like digit sequences, and excessive length
 * so no customer or phone PII is ever forwarded to Clarity.
 */
function sanitizeTagValue(raw: string | undefined, maxLen: number): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (/\S+@\S+\.\S+/.test(trimmed)) return undefined;
  if (/\b\d{7,15}\b/.test(trimmed.replace(/[\s+()-]/g, ""))) return undefined;

  return trimmed.slice(0, maxLen);
}

function readTagStore(): Record<string, string[]> {
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      const raw = window.sessionStorage.getItem(SESSION_TAGS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          const clean: Record<string, string[]> = {};
          for (const [key, val] of Object.entries(parsed)) {
            if (Array.isArray(val)) {
              clean[key] = val.filter((item): item is string => typeof item === "string");
            }
          }
          return clean;
        }
      }
    }
  } catch {
    // Fallback to in-memory store when sessionStorage is blocked
  }

  return Object.fromEntries(memoryTagStore.entries());
}

function appendUniqueTagValue(key: string, value: string): string[] {
  const store = readTagStore();
  const existing = store[key] ?? [];
  const next = existing.includes(value)
    ? existing
    : [...existing, value].slice(-MAX_ARRAY_VALUES);

  memoryTagStore.set(key, next);
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      store[key] = next;
      window.sessionStorage.setItem(SESSION_TAGS_STORAGE_KEY, JSON.stringify(store));
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }

  return next;
}

/**
 * Resets in-memory tag cache (intended for unit tests).
 */
export function __resetClarityTagStoreForTest(): void {
  memoryTagStore.clear();
  try {
    if (typeof window !== "undefined" && window.sessionStorage) {
      window.sessionStorage.removeItem(SESSION_TAGS_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

/**
 * Tracks a WorkerHub interaction in Microsoft Clarity using accumulated
 * array tags (preventing multi-click overwrites within one session) and
 * distinct surface/method custom events before external navigation occurs.
 */
export function trackClarityEvent(
  eventName: ClarityEventName,
  context: ClarityInteractionContext
): void {
  if (typeof window === "undefined") return;
  const clarity = window.clarity;
  if (typeof clarity !== "function") return;

  const safeWorkerId = sanitizeTagValue(context.workerId, 40) ?? "unknown";
  const safeWorkerName = sanitizeTagValue(context.workerName, 80) ?? "Worker";
  const safeSurface = context.surface;

  try {
    const workerIds = appendUniqueTagValue("worker_id", safeWorkerId);
    const workerNames = appendUniqueTagValue("worker_name", safeWorkerName);
    const surfaces = appendUniqueTagValue("surface", safeSurface);

    clarity("set", "worker_id", workerIds);
    clarity("set", "worker_name", workerNames);
    clarity("set", "surface", surfaces);

    const targetRecord = `${safeWorkerId}:${safeWorkerName}:${safeSurface}`;
    const targetTagKey = `${eventName}_targets`;
    const scopedTargets = appendUniqueTagValue(targetTagKey, targetRecord);
    clarity("set", targetTagKey, scopedTargets);

    clarity("event", eventName);
    if (eventName === "contact_phone" || eventName === "contact_whatsapp") {
      clarity("event", `${eventName}_${safeSurface}`);
    }
  } catch {
    // Analytics must never interrupt user interactions or navigation
  }
}
