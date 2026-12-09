/**
 * Server-only Worker Data Access Layer
 *
 * Used by Server Components, generateMetadata(), and sitemap.ts.
 * Enforces strict production failure semantics so transient Supabase errors
 * never silently produce incomplete sitemaps, partial directories, or false 404s.
 */

import { cache } from "react";
import {
  getWorkers as apiGetWorkers,
  getWorkerById as apiGetWorkerById,
} from "@/lib/workers-api";
import { workers as localSeedWorkers } from "@/data/workers";
import type { Worker } from "@/lib/types";

export const SERVER_SUPABASE_TIMEOUT_MS = 5000;

export interface ServerWorkersResult {
  workers: Worker[];
  source: "supabase" | "seed-fallback";
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(
    url &&
      key &&
      !url.includes("placeholder-url.supabase.co") &&
      !key.includes("placeholder-anon-key")
  );
}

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

async function withServerTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(
      () => reject(new Error(`Supabase server request timed out after ${timeoutMs}ms`)),
      timeoutMs
    );
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

function mergeWorkers(localList: Worker[], remoteList: Worker[]): Worker[] {
  const workerMap = new Map<string, Worker>();
  for (const w of localList) {
    if (!isTestWorker(w)) workerMap.set(w.id, w);
  }
  for (const w of remoteList) {
    if (!isTestWorker(w)) workerMap.set(w.id, w);
  }
  return Array.from(workerMap.values()).sort(
    (a, b) => (b.rating ?? 0) - (a.rating ?? 0)
  );
}

/**
 * Fetch all active, non-test workers on the server.
 * When `strict` is true (default), production requests throw on Supabase errors
 * instead of silently treating local seed data as the full production dataset.
 */
export const getAllWorkersServer = cache(
  async (strict = true): Promise<ServerWorkersResult> => {
    const validSeed = localSeedWorkers.filter((w) => !isTestWorker(w));

    if (!isSupabaseConfigured()) {
      if (process.env.NODE_ENV === "production" && strict) {
        throw new Error(
          "Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY) are required in production."
        );
      }
      return { workers: validSeed, source: "seed-fallback" };
    }

    try {
      const remote = await withServerTimeout(
        apiGetWorkers(),
        SERVER_SUPABASE_TIMEOUT_MS
      );
      return {
        workers: mergeWorkers(validSeed, remote ?? []),
        source: "supabase",
      };
    } catch (err) {
      if (process.env.NODE_ENV === "production" && strict) {
        throw new Error(
          `Failed to load production worker dataset from Supabase: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
      console.warn("[workers-server] Falling back to local seed workers:", err);
      return { workers: validSeed, source: "seed-fallback" };
    }
  }
);

/**
 * Fetch a single active, non-test worker by ID on the server.
 * Throws in strict production mode if Supabase fails, preventing false 404s.
 */
export const getWorkerByIdServer = cache(
  async (id: string, strict = true): Promise<Worker | undefined> => {
    const seedMatch = localSeedWorkers.find(
      (w) => w.id === id && !isTestWorker(w)
    );

    if (!isSupabaseConfigured()) {
      if (process.env.NODE_ENV === "production" && strict) {
        throw new Error(
          "Supabase environment variables (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY) are required in production."
        );
      }
      return seedMatch;
    }

    try {
      const remote = await withServerTimeout(
        apiGetWorkerById(id),
        SERVER_SUPABASE_TIMEOUT_MS
      );
      if (remote) {
        return isTestWorker(remote) ? undefined : remote;
      }
      return seedMatch;
    } catch (err) {
      if (process.env.NODE_ENV === "production" && strict) {
        throw new Error(
          `Failed to load worker "${id}" from Supabase in production: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
      console.warn(`[workers-server] Falling back to seed for worker "${id}":`, err);
      return seedMatch;
    }
  }
);
