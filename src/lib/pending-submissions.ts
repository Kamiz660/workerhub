import type { Worker } from "@/lib/types";

const PENDING_STORAGE_KEY = "workerhub_pending_submissions";
const MAX_PENDING_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export interface PendingSubmissionRecord {
  worker: Worker;
  submittedAt: number;
}

/**
 * Save only minimal display information for the sender's local "Under Review" card.
 * Never stores email, phone, or verification claims, and never acts as auth or public truth.
 */
export function savePendingSubmission(worker: Worker): void {
  if (typeof window === "undefined") return;

  const minimalWorker: Worker = {
    id: worker.id,
    name: worker.name,
    profession: worker.profession,
    category: worker.category,
    rating: 0,
    reviewCount: 0,
    location: worker.location,
    experience: worker.experience ?? null,
    jobsCompleted: 0,
    hourlyRate: worker.hourlyRate ?? null,
    bio: worker.bio || "",
    services: Array.isArray(worker.services) ? worker.services : [],
    languages: worker.languages,
    status: "pending",
    verified: false,
    available: worker.available ?? true,
    phone: "",
    email: "",
    image: worker.image || "",
  };

  try {
    const existing = getPendingSubmissions();
    const deduped = existing.filter((w) => w.id !== minimalWorker.id);
    const next: PendingSubmissionRecord[] = [
      { worker: minimalWorker, submittedAt: Date.now() },
      ...deduped.map((w) => ({ worker: w, submittedAt: Date.now() })),
    ].slice(0, 10);
    localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Return unexpired pending submissions saved in this browser, pruning any IDs
 * that are already approved in the public worker dataset.
 */
export function getPendingSubmissions(approvedIds?: Set<string>): Worker[] {
  if (typeof window === "undefined") return [];

  try {
    const raw = localStorage.getItem(PENDING_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw) as PendingSubmissionRecord[];
    if (!Array.isArray(parsed)) return [];

    const now = Date.now();
    const kept = parsed.filter((entry) => {
      if (!entry?.worker?.id || typeof entry.submittedAt !== "number") return false;
      if (now - entry.submittedAt > MAX_PENDING_AGE_MS) return false;
      if (approvedIds?.has(entry.worker.id)) return false;
      return true;
    });

    if (kept.length !== parsed.length) {
      if (kept.length === 0) {
        localStorage.removeItem(PENDING_STORAGE_KEY);
      } else {
        localStorage.setItem(PENDING_STORAGE_KEY, JSON.stringify(kept));
      }
    }

    return kept.map((entry) => ({
      ...entry.worker,
      status: "pending",
      verified: false,
      rating: 0,
      reviewCount: 0,
      jobsCompleted: 0,
      phone: "",
      email: "",
    }));
  } catch {
    return [];
  }
}
