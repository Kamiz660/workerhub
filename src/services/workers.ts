/**
 * Workers Service
 *
 * Abstract data access layer for worker and review data.
 * Delegates to workers-api.ts for database operations with a local-first
 * instant cache layer for the validation phase.
 *
 * UI components interact exclusively with this service.
 */

import {
  getWorkers as apiGetWorkers,
  getWorkerById as apiGetWorkerById,
  searchWorkers as apiSearchWorkers,
  getReviewsByWorkerId as apiGetReviewsByWorkerId,
  hasUserReviewedWorker as apiHasUserReviewedWorker,
  addReview as apiAddReview,
  type InsertReviewInput,
} from "@/lib/workers-api";
import { workers as localSeedWorkers, categories, reviews } from "@/data/workers";
import { matchesLocationFilter, normalizeLocationQuery } from "@/lib/constants";
import type { Worker, CategoryInfo, Review } from "@/lib/types";

/**
 * Validation Phase Feature Flag:
 * - When `true`: Search and profile resolution resolve instantly from local seed cache
 *   with graceful background Supabase merge & timeout resilience.
 * - When `false`: All queries go directly to Supabase.
 */
export const USE_LOCAL_CACHE_FIRST = true;

const malayalamToEnglishMap: Record<string, string> = {
  // Towns
  "കൂത്താട്ടുകുളം": "Koothattukulam",
  "മൂവാറ്റുപുഴ": "Muvattupuzha",
  "പിറവം": "Piravom",
  "തൊടുപുഴ": "Thodupuzha",
  "പെരുമ്പാവൂർ": "Perumbavoor",
  "കോലഞ്ചേരി": "Kolenchery",
  
  // Jobs/Categories
  "ഇലക്ട്രീഷ്യൻ": "electrician",
  "പ്ലംബർ": "plumber",
  "കാർപെന്റർ": "carpenter",
  "പെയിന്റർ": "painter",
  "ടെക്നീഷ്യൻ": "technician",
  "ക്ലീനർ": "cleaner",
  "മേസൺ": "mason",
  "വെൽഡർ": "welder",
  "മെക്കാനിക്": "mechanic",
  "മറ്റുള്ളവ": "more"
};

/** Utility to race a promise against a timeout */
async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("Supabase request timed out")), timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timeoutId!);
  }
}

/** Check if a worker entry is a test record */
function isTestWorker(worker: Worker): boolean {
  const name = worker.name?.toLowerCase().trim() || "";
  return (
    name.includes("testuser") ||
    name.includes("test user") ||
    name === "test" ||
    name === "test worker" ||
    name.startsWith("test ") ||
    name.endsWith(" test")
  );
}

interface CacheEntry {
  data: Worker[];
  timestamp: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const SUPABASE_TIMEOUT_MS = 1500;
const REVIEWS_TIMEOUT_MS = 5000;

function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(
    url &&
      key &&
      !url.includes("placeholder-url.supabase.co") &&
      !key.includes("placeholder-anon-key")
  );
}

// Caches only store data that was verified/merged with a successful Supabase response.
// Failed or timed-out network calls must never mark local-only results as fresh cache.
const searchCache = new Map<string, CacheEntry>();
const locationPoolCache = new Map<string, CacheEntry>();
let allWorkersCache: CacheEntry | null = null;

// In-flight deduplication so identical concurrent calls share a single network request
const inFlightSearches = new Map<string, Promise<Worker[]>>();
let inFlightAllWorkers: Promise<Worker[]> | null = null;

function isCacheFresh(entry: CacheEntry | null | undefined): entry is CacheEntry {
  return Boolean(entry && Date.now() - entry.timestamp < CACHE_TTL_MS);
}

/** Clear all cached worker queries (e.g. after adding a new worker). */
export function invalidateWorkerCache(): void {
  searchCache.clear();
  locationPoolCache.clear();
  allWorkersCache = null;
}

/** Normalize and translate search inputs to canonical cache keys. */
function normalizeSearchParams(locationQuery: string, jobQuery: string) {
  const normalizedLocation = locationQuery.trim();
  const normalizedJob = jobQuery.trim();
  const mappedLocation = normalizeLocationQuery(
    malayalamToEnglishMap[normalizedLocation] || normalizedLocation
  );
  const mappedJob = malayalamToEnglishMap[normalizedJob] || normalizedJob;
  const cacheKey = `${mappedLocation.toLowerCase()}::${mappedJob.toLowerCase()}`;
  return { mappedLocation, mappedJob, cacheKey };
}

/** Filter any worker list by location and job query, excluding test records. */
function filterWorkersList(
  list: Worker[],
  locationQuery: string,
  jobQuery: string
): Worker[] {
  const job = jobQuery.toLowerCase().trim();

  return list
    .filter((w) => !isTestWorker(w))
    .filter((w) => {
      const matchLoc = matchesLocationFilter(w.location, locationQuery);
      const matchJob =
        !job ||
        w.name.toLowerCase().includes(job) ||
        w.profession.toLowerCase().includes(job) ||
        w.category.toLowerCase().includes(job) ||
        (w.services && w.services.some((s) => s.toLowerCase().includes(job))) ||
        (w.bio ? w.bio.toLowerCase().includes(job) : false);
      return matchLoc && matchJob;
    });
}

/** Filter any worker list by location and job query (supporting Malayalam labels). */
export function filterWorkers(
  list: Worker[],
  locationQuery: string,
  jobQuery: string
): Worker[] {
  const { mappedLocation, mappedJob } = normalizeSearchParams(
    locationQuery,
    jobQuery
  );
  return filterWorkersList(list, mappedLocation, mappedJob);
}

/** Deduplicate and merge local and remote worker lists (remote takes precedence). */
function mergeWorkers(localList: Worker[], remoteList: Worker[]): Worker[] {
  const workerMap = new Map<string, Worker>();
  for (const w of localList) {
    if (!isTestWorker(w)) workerMap.set(w.id, w);
  }
  for (const w of remoteList) {
    if (!isTestWorker(w)) workerMap.set(w.id, w);
  }
  return Array.from(workerMap.values());
}

const SESSION_SHUFFLE_KEY = "workerhub_shuffle_seed";

function hashSeedKey(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Return a stable per-browser-session shuffle seed (falling back to daily YYYY-MM-DD). */
export function getSessionShuffleSeed(): string {
  const dailyFallback = new Date().toISOString().slice(0, 10);
  if (typeof window === "undefined") return dailyFallback;
  try {
    const existing = window.sessionStorage.getItem(SESSION_SHUFFLE_KEY);
    if (existing) return existing;
    const generated = `${dailyFallback}-${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_SHUFFLE_KEY, generated);
    return generated;
  } catch {
    return dailyFallback;
  }
}

/**
 * Keep workers with real reviews (rating > 0) at the top (without sorting by
 * rating value) and deterministically shuffle rating === 0 workers by seed.
 */
export function orderWorkersForDisplay(
  list: Worker[],
  seed: string | null
): Worker[] {
  const rated = list.filter((w) => (w.rating ?? 0) > 0);
  const unrated = list.filter((w) => (w.rating ?? 0) <= 0);

  if (!seed || unrated.length <= 1) {
    return [...rated, ...unrated];
  }

  const shuffledUnrated = [...unrated].sort((a, b) => {
    const diff = hashSeedKey(`${seed}:${a.id}`) - hashSeedKey(`${seed}:${b.id}`);
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  });

  return [...rated, ...shuffledUnrated];
}

/**
 * Synchronously return the best immediately available workers (fresh Supabase-merged
 * cache first, otherwise local seed matches) alongside freshness status.
 */
export function getImmediateSearchWorkers(
  locationQuery: string,
  jobQuery: string
): { workers: Worker[]; isFresh: boolean } {
  const { mappedLocation, mappedJob, cacheKey } = normalizeSearchParams(
    locationQuery,
    jobQuery
  );

  const exactCached = searchCache.get(cacheKey);
  if (isCacheFresh(exactCached)) {
    return { workers: exactCached.data, isFresh: true };
  }

  if (isCacheFresh(allWorkersCache)) {
    return {
      workers: filterWorkersList(allWorkersCache.data, mappedLocation, mappedJob),
      isFresh: true,
    };
  }

  const locKey = mappedLocation.toLowerCase();
  const locPool = locationPoolCache.get(locKey);
  if (isCacheFresh(locPool)) {
    return {
      workers: filterWorkersList(locPool.data, mappedLocation, mappedJob),
      isFresh: true,
    };
  }

  return {
    workers: filterWorkersList(localSeedWorkers, mappedLocation, mappedJob),
    isFresh: false,
  };
}

/** Get all workers (cache-aware, deduplicated, local-first with Supabase merge). */
export async function getWorkers(): Promise<Worker[]> {
  if (!USE_LOCAL_CACHE_FIRST) {
    const raw = await apiGetWorkers();
    return raw.filter((w) => !isTestWorker(w));
  }

  if (isCacheFresh(allWorkersCache)) {
    return allWorkersCache.data;
  }

  if (inFlightAllWorkers) {
    return inFlightAllWorkers;
  }

  inFlightAllWorkers = (async () => {
    try {
      const remote = await withTimeout(apiGetWorkers(), SUPABASE_TIMEOUT_MS);
      const merged = mergeWorkers(localSeedWorkers, remote ?? []);
      allWorkersCache = { data: merged, timestamp: Date.now() };
      return merged;
    } catch {
      // Silently fallback to local seed data on Supabase timeout/error without caching as fresh
      return filterWorkersList(localSeedWorkers, "", "");
    } finally {
      inFlightAllWorkers = null;
    }
  })();

  return inFlightAllWorkers;
}

/** Find a single worker by ID (checks cached remote data + local seed, Supabase if needed). */
export async function getWorkerById(
  id: string
): Promise<Worker | undefined> {
  if (isCacheFresh(allWorkersCache)) {
    const cachedMatch = allWorkersCache.data.find((w) => w.id === id);
    if (cachedMatch && !isTestWorker(cachedMatch)) return cachedMatch;
  }

  // Always check local seed first for instant resolution
  const local = localSeedWorkers.find((w) => w.id === id);
  if (local && !isTestWorker(local)) return local;

  // Only hit Supabase if no local match
  try {
    const remote = USE_LOCAL_CACHE_FIRST
      ? await withTimeout(apiGetWorkerById(id), SUPABASE_TIMEOUT_MS)
      : await apiGetWorkerById(id);
    if (remote && !isTestWorker(remote)) return remote;
  } catch {
    // Silently fallback on Supabase error/offline
  }

  return undefined;
}

/** Get all service categories (static data). */
export function getCategories(): CategoryInfo[] {
  return categories;
}

/**
 * Search/filter workers by location and job query.
 * Uses fresh Supabase-verified cache when available, deduplicates concurrent
 * requests, and never caches failed/timed-out fallbacks as fresh data.
 */
export async function searchWorkers(
  locationQuery: string,
  jobQuery: string
): Promise<Worker[]> {
  const { mappedLocation, mappedJob, cacheKey } = normalizeSearchParams(
    locationQuery,
    jobQuery
  );

  if (!USE_LOCAL_CACHE_FIRST) {
    const raw = await apiSearchWorkers(mappedLocation, mappedJob);
    return raw.filter((w) => !isTestWorker(w));
  }

  const exactCached = searchCache.get(cacheKey);
  if (isCacheFresh(exactCached)) {
    return exactCached.data;
  }

  if (isCacheFresh(allWorkersCache)) {
    const derived = filterWorkersList(allWorkersCache.data, mappedLocation, mappedJob);
    searchCache.set(cacheKey, { data: derived, timestamp: allWorkersCache.timestamp });
    return derived;
  }

  const locKey = mappedLocation.toLowerCase();
  const locPool = locationPoolCache.get(locKey);
  if (isCacheFresh(locPool)) {
    const derived = filterWorkersList(locPool.data, mappedLocation, mappedJob);
    searchCache.set(cacheKey, { data: derived, timestamp: locPool.timestamp });
    return derived;
  }

  const existingInFlight = inFlightSearches.get(cacheKey);
  if (existingInFlight) {
    return existingInFlight;
  }

  const localMatches = filterWorkersList(localSeedWorkers, mappedLocation, mappedJob);

  const searchPromise = (async () => {
    try {
      const remoteWorkers = await withTimeout(
        apiSearchWorkers(mappedLocation, mappedJob),
        SUPABASE_TIMEOUT_MS
      );

      const merged = mergeWorkers(localMatches, remoteWorkers ?? []);
      const now = Date.now();
      searchCache.set(cacheKey, { data: merged, timestamp: now });

      // An unfiltered job query for a location gives the full worker set for that location
      if (!mappedJob) {
        locationPoolCache.set(locKey, { data: merged, timestamp: now });
        if (!mappedLocation) {
          allWorkersCache = { data: merged, timestamp: now };
        }
      }

      return merged;
    } catch {
      // Do NOT cache local fallback on network timeout/error so future searches still sync
      return localMatches;
    } finally {
      inFlightSearches.delete(cacheKey);
    }
  })();

  inFlightSearches.set(cacheKey, searchPromise);
  return searchPromise;
}

/** Get all reviews for a specific worker from Supabase. */
export async function getReviewsByWorkerId(workerId: string): Promise<Review[]> {
  if (!isSupabaseConfigured()) {
    return reviews.filter((r) => r.workerId === workerId);
  }

  try {
    return await withTimeout(apiGetReviewsByWorkerId(workerId), REVIEWS_TIMEOUT_MS);
  } catch (err) {
    console.error(`[workers-service] Failed to load reviews for "${workerId}":`, err);
    throw err;
  }
}

/** Check whether the currently authenticated user has already reviewed this worker. */
export async function hasUserReviewedWorker(workerId: string): Promise<boolean> {
  if (!isSupabaseConfigured()) {
    return false;
  }

  return withTimeout(apiHasUserReviewedWorker(workerId), REVIEWS_TIMEOUT_MS);
}

/** Submit a new customer review for a worker. */
export async function submitReview(input: InsertReviewInput): Promise<Review> {
  return apiAddReview(input);
}
