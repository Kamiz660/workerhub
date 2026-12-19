/**
 * Workers API - Centralized data access layer for Supabase reads and registration API.
 *
 * Public reads use the anon Supabase client (enforcing RLS + column-level SELECT).
 * Writes go exclusively through POST /api/workers (server-side validation + rate limiting).
 */

import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { normalizeLocationQuery } from "@/lib/constants";
import { getAccessToken } from "@/features/auth/auth-service";
import type { Worker, Review, WorkerOwnerStatus } from "@/lib/types";

export const PUBLIC_WORKER_COLUMNS =
  "id,name,profession,category,rating,reviewCount,location,experience,jobsCompleted,hourlyRate,bio,services,certifications,work_highlights,languages,verified,available,phone,image,status,created_at";

export const PUBLIC_REVIEW_COLUMNS =
  "id,worker_id,author_name,rating,comment,created_at";

// ─── Validation Schema ─────────────────────────────────────────────

export const VALID_CATEGORIES = [
  "electrician",
  "plumber",
  "carpenter",
  "painter",
  "technician",
  "cleaner",
  "mason",
  "welder",
] as const;

export const MIN_SUBMISSION_ELAPSED_MS = 3000;

const PROMO_LINK_REGEX =
  /(?:https?:\/\/|www\.|wa\.me\/|t\.me\/|\b[a-z0-9-]{2,}\.(?:com|in)(?=$|[\s/),.!?:]))/i;
const REPEATED_CHAR_SPAM_REGEX = /(.)\1{3,}/iu;
const PLACEHOLDER_WORD_REGEX = /\b(test|demo|asdf|qwerty)\b/i;
const VAGUE_LOCATIONS = new Set([
  "kerala",
  "india",
  "kerala india",
  "kerala, india",
]);
const OUT_OF_STATE_LOCATION_PATTERNS = [
  /\btamil\s*nadu\b/i,
  /\bkarnataka\b/i,
  /\bmaharashtra\b/i,
  /\bandhra\s*pradesh\b/i,
  /\btelangana\b/i,
  /\buttar\s*pradesh\b/i,
  /\b(?:new\s+)?delhi\b/i,
  /\bmumbai\b/i,
  /\bbangalore\b/i,
  /\bbengaluru\b/i,
  /\bchennai\b/i,
  /\bvellore\b/i,
  /\bdindigul\b/i,
  /\bkanpur\b/i,
  /\bhyderabad\b/i,
  /\bpune\b/i,
  /\bkolkata\b/i,
  /\bcoimbatore\b/i,
  /\bmadurai\b/i,
  /\bmysuru\b/i,
  /\bmysore\b/i,
  /\bpattabiram\b/i,
  /\bvidyaranya\b/i,
];

/**
 * Strip formatting characters and normalize Indian mobile prefixes (+91, 91, leading 0).
 */
export function normalizeIndianMobile(raw: string): string {
  const compact = raw.trim().replace(/[\s().-]/g, "");
  if (compact.startsWith("+91")) {
    return compact.slice(3);
  }
  if (compact.startsWith("91") && compact.length === 12) {
    return compact.slice(2);
  }
  if (compact.startsWith("0") && compact.length === 11) {
    return compact.slice(1);
  }
  return compact;
}

export function containsPromotionalLink(value: string): boolean {
  return PROMO_LINK_REGEX.test(value);
}

export function containsRepeatedCharSpam(value: string): boolean {
  return REPEATED_CHAR_SPAM_REGEX.test(value);
}

export function containsPlaceholderWord(value: string): boolean {
  return PLACEHOLDER_WORD_REGEX.test(value);
}

export function countAlphabeticChars(value: string): number {
  return (value.match(/\p{L}/gu) ?? []).length;
}

export function isVagueLocation(value: string): boolean {
  const normalized = value.trim().toLowerCase().replace(/[.,]+$/g, "");
  return VAGUE_LOCATIONS.has(normalized);
}

export function getOutOfStateLocationWarning(location: string): string | null {
  const trimmed = location.trim();
  if (!trimmed) return null;
  if (OUT_OF_STATE_LOCATION_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return "WorkerHub currently focuses on Kerala, though you can still submit.";
  }
  return null;
}

export function isSubmissionTooFast(
  formOpenedAt: number | undefined,
  now = Date.now()
): boolean {
  if (typeof formOpenedAt !== "number") return false;
  if (!Number.isFinite(formOpenedAt)) return true;
  if (formOpenedAt > now + 5000) return true;
  return now - formOpenedAt < MIN_SUBMISSION_ELAPSED_MS;
}

export const InsertWorkerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be 80 characters or fewer")
    .refine((val) => !/\d/.test(val), "Name cannot contain numbers")
    .refine(
      (val) => !containsPlaceholderWord(val),
      "Please enter your real name"
    )
    .refine(
      (val) => !containsPromotionalLink(val),
      "Links or websites are not allowed in your name"
    )
    .refine(
      (val) => !containsRepeatedCharSpam(val),
      "Please enter a valid name without repeated characters"
    ),
  profession: z
    .string()
    .trim()
    .max(80, "Profession is too long")
    .refine(
      (val) => val.length === 0 || countAlphabeticChars(val) >= 3,
      "Profession must contain at least 3 letters"
    )
    .refine(
      (val) => val.length === 0 || !containsPlaceholderWord(val),
      "Please enter a valid profession"
    )
    .refine(
      (val) => val.length === 0 || !containsPromotionalLink(val),
      "Links or websites are not allowed in profession"
    )
    .refine(
      (val) => val.length === 0 || !containsRepeatedCharSpam(val),
      "Please enter a valid profession without repeated characters"
    )
    .optional()
    .default(""),
  category: z.enum(VALID_CATEGORIES, "Select a valid category"),
  location: z
    .string()
    .trim()
    .min(2, "Location is required")
    .max(100, "Location must be 100 characters or fewer")
    .refine(
      (val) => !isVagueLocation(val),
      "Please enter your town or locality, not just a state or country"
    ),
  phone: z
    .string()
    .trim()
    .min(10, "Please enter a valid 10-digit Indian mobile number")
    .max(20, "Phone number is too long")
    .regex(/^[+\d\s().-]{10,20}$/, "Phone number contains invalid characters")
    .transform((val) => normalizeIndianMobile(val))
    .refine(
      (digits) => /^[6-9]\d{9}$/.test(digits),
      "Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9"
    )
    .refine(
      (digits) =>
        !/^(\d)\1{7,}$/.test(digits) &&
        !"1234567890".includes(digits) &&
        !"0123456789".includes(digits),
      "Please enter a valid phone number"
    ),
  email: z.string().trim().email("Invalid email").or(z.literal("")).optional(),
  hourlyRate: z.number().min(0, "Rate cannot be negative").max(50000).nullable().optional(),
  experience: z.number().min(0).max(60).nullable().optional(),
  bio: z
    .string()
    .trim()
    .max(500, "Bio must be 500 characters or fewer")
    .refine(
      (val) => val.length === 0 || !containsPromotionalLink(val),
      "Links or websites are not allowed in your bio"
    )
    .refine(
      (val) => val.length === 0 || !containsRepeatedCharSpam(val),
      "Please remove repeated character spam from your bio"
    )
    .optional()
    .default(""),
  services: z
    .array(
      z
        .string()
        .trim()
        .max(80)
        .refine(
          (val) => !containsPromotionalLink(val),
          "Links or websites are not allowed in services"
        )
        .refine(
          (val) => !containsRepeatedCharSpam(val),
          "Please remove repeated character spam from services"
        )
    )
    .max(20)
    .optional()
    .default([]),
  image: z.string().optional().default(""),
  hp_website: z.string().optional().default(""),
  formOpenedAt: z.number().finite().optional(),
});

export type InsertWorkerInput = z.infer<typeof InsertWorkerSchema>;

export const InsertReviewSchema = z.object({
  workerId: z.string().trim().min(1, "Worker ID is required").max(100),
  rating: z
    .number()
    .int("Rating must be a whole number")
    .min(1, "Please select a rating between 1 and 5")
    .max(5, "Please select a rating between 1 and 5"),
  comment: z
    .string()
    .trim()
    .min(10, "Review must be at least 10 characters")
    .max(500, "Review must be 500 characters or fewer"),
  hp_website: z.string().optional().default(""),
});

export type InsertReviewInput = z.infer<typeof InsertReviewSchema>;

interface ReviewRow {
  id: string;
  worker_id: string;
  author_name: string;
  rating: number;
  comment: string;
  created_at: string;
}

function mapReviewRow(row: ReviewRow): Review {
  return {
    id: row.id,
    workerId: row.worker_id,
    author: row.author_name,
    rating: row.rating,
    comment: row.comment,
    date: row.created_at,
  };
}

// ─── File Upload Validation ─────────────────────────────────────────

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export function validateProfilePic(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return "Only JPEG, PNG, and WebP images are allowed";
  }
  if (file.size > MAX_FILE_SIZE) {
    return "Image must be smaller than 5MB";
  }
  return null;
}

export const UpdateWorkerCredentialsSchema = z.object({
  profession: z
    .string()
    .trim()
    .max(80)
    .optional()
    .default("")
    .refine(
      (val) => !val || countAlphabeticChars(val) >= 3,
      "Profession must contain at least 3 letters"
    )
    .refine(
      (val) => !val || (!containsPromotionalLink(val) && !containsRepeatedCharSpam(val) && !containsPlaceholderWord(val)),
      "Profession contains disallowed text or links"
    ),
  location: z
    .string()
    .trim()
    .min(2, "Location is required")
    .max(100)
    .refine(
      (val) => !isVagueLocation(val),
      "Please enter your town or locality, not just a state or country"
    )
    .optional(),
  experience: z.number().int().min(0).max(70).nullable().optional(),
  hourlyRate: z.number().int().min(0).max(50000).nullable().optional(),
  available: z.boolean().optional(),
  bio: z
    .string()
    .trim()
    .max(1000)
    .refine(
      (val) => !val || (!containsPromotionalLink(val) && !containsRepeatedCharSpam(val)),
      "Bio cannot contain links or repeated-character spam"
    )
    .optional(),
  services: z
    .array(
      z
        .string()
        .trim()
        .min(2)
        .max(60)
        .refine(
          (val) => !containsPromotionalLink(val) && !containsRepeatedCharSpam(val),
          "Services cannot contain links or repeated-character spam"
        )
    )
    .max(15)
    .optional(),
  certifications: z.array(z.string().trim().min(2).max(100)).max(10).optional(),
  workHighlights: z.array(z.string().trim().min(2).max(140)).max(10).optional(),
  languages: z.array(z.string().trim().min(2).max(40)).max(10).optional(),
});

export type UpdateWorkerCredentialsInput = z.infer<typeof UpdateWorkerCredentialsSchema>;

interface WorkerDbRow extends Omit<Worker, "workHighlights"> {
  work_highlights?: string[];
}

function mapWorkerRow(row: WorkerDbRow): Worker {
  const { work_highlights, ...rest } = row;
  return {
    ...rest,
    certifications: Array.isArray(rest.certifications) ? rest.certifications : [],
    workHighlights: Array.isArray(work_highlights) ? work_highlights : [],
    languages: Array.isArray(rest.languages) ? rest.languages : [],
  };
}

// ─── Queries (Public anon client, RLS + column grants enforced) ─────

export async function getWorkers(): Promise<Worker[]> {
  const { data, error } = await supabase
    .from("workers")
    .select(PUBLIC_WORKER_COLUMNS)
    .order("rating", { ascending: false });

  if (error) throw new Error(`Failed to fetch workers: ${error.message}`);
  return ((data ?? []) as WorkerDbRow[]).map(mapWorkerRow);
}

export async function getWorkerById(
  id: string
): Promise<Worker | undefined> {
  const { data, error } = await supabase
    .from("workers")
    .select(PUBLIC_WORKER_COLUMNS)
    .eq("id", id)
    .single();

  if (error) return undefined;
  return mapWorkerRow(data as WorkerDbRow);
}

export async function searchWorkers(
  locationQuery: string,
  jobQuery: string
): Promise<Worker[]> {
  let query = supabase.from("workers").select(PUBLIC_WORKER_COLUMNS);

  if (locationQuery.trim()) {
    query = query.ilike("location", `%${normalizeLocationQuery(locationQuery)}%`);
  }

  if (jobQuery.trim()) {
    const search = `%${jobQuery.trim()}%`;
    query = query.or(
      `name.ilike.${search},profession.ilike.${search},category.ilike.${search}`
    );
  }

  query = query.order("rating", { ascending: false });

  const { data, error } = await query;
  if (error) throw new Error(`Search failed: ${error.message}`);
  return ((data ?? []) as WorkerDbRow[]).map(mapWorkerRow);
}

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

export async function getWorkerOwnerStatus(
  workerId: string
): Promise<WorkerOwnerStatus> {
  if (!isSupabaseConfigured() || typeof supabase.rpc !== "function") {
    return { isClaimed: false, isOwner: false, ownerId: null };
  }
  const { data, error } = await supabase.rpc("get_worker_owner_status", {
    p_worker_id: workerId,
  });

  if (error || !Array.isArray(data) || data.length === 0) {
    return { isClaimed: false, isOwner: false, ownerId: null };
  }

  const row = data[0] as {
    is_claimed?: boolean;
    is_owner?: boolean;
    owner_id?: string | null;
  };
  return {
    isClaimed: Boolean(row.is_claimed),
    isOwner: Boolean(row.is_owner),
    ownerId: row.owner_id ?? null,
  };
}

export async function getMyWorkerListing(): Promise<Worker | null> {
  if (!isSupabaseConfigured() || typeof supabase.rpc !== "function") {
    return null;
  }
  const { data, error } = await supabase.rpc("get_my_worker_listing");
  if (error || !Array.isArray(data) || data.length === 0) {
    return null;
  }
  return mapWorkerRow(data[0] as WorkerDbRow);
}

// ─── Mutations (Server API route) ───────────────────────────────────

export async function addWorker(
  input: InsertWorkerInput,
  avatarFile?: File | null
): Promise<Worker> {
  const parsed = InsertWorkerSchema.parse(input);

  if (parsed.hp_website) {
    throw new Error("Invalid submission.");
  }

  const token = await getAccessToken();
  const authHeaders: Record<string, string> = token
    ? { Authorization: `Bearer ${token}` }
    : {};

  let response: Response;
  if (avatarFile) {
    const validationError = validateProfilePic(avatarFile);
    if (validationError) throw new Error(validationError);

    const formData = new FormData();
    formData.append("payload", JSON.stringify(parsed));
    formData.append("avatar", avatarFile);

    response = await fetch("/api/workers", {
      method: "POST",
      headers: authHeaders,
      body: formData,
    });
  } else {
    response = await fetch("/api/workers", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify(parsed),
    });
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body?.error === "string"
        ? body.error
        : "Failed to submit worker profile. Please try again."
    );
  }

  return body.worker as Worker;
}

export async function updateWorkerCredentials(
  workerId: string,
  input: UpdateWorkerCredentialsInput
): Promise<Worker> {
  const parsed = UpdateWorkerCredentialsSchema.parse(input);
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Please log in to edit your credentials.");
  }

  const response = await fetch(`/api/workers/${encodeURIComponent(workerId)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(parsed),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body?.error === "string"
        ? body.error
        : "Failed to update credentials."
    );
  }

  return body.worker as Worker;
}

export async function verifyAndClaimWorkerWithOtp(
  workerId: string,
  phone: string
): Promise<{ workerId: string }> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Please log in as a Service Provider first.");
  }

  const response = await fetch(
    `/api/workers/${encodeURIComponent(workerId)}/claim`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: "otp_verify", phone }),
    }
  );

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body?.error === "string"
        ? body.error
        : "Could not claim this worker profile."
    );
  }

  return { workerId: body.workerId as string };
}

export async function checkWorkerPhoneMatchesForOtp(
  workerId: string,
  phone: string
): Promise<{ matches: boolean; alreadyClaimed?: boolean }> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Please log in as a Service Provider first.");
  }

  const response = await fetch(
    `/api/workers/${encodeURIComponent(workerId)}/claim`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: "check_phone", phone }),
    }
  );

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body?.error === "string"
        ? body.error
        : "Unable to verify phone match."
    );
  }

  return {
    matches: Boolean(body.matches),
    alreadyClaimed: Boolean(body.alreadyClaimed),
  };
}

export async function submitWorkerClaimRequest(
  workerId: string,
  phone: string,
  details: string
): Promise<{ message: string }> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Please log in as a Service Provider first.");
  }

  const response = await fetch(
    `/api/workers/${encodeURIComponent(workerId)}/claim`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ mode: "admin_request", phone, details }),
    }
  );

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body?.error === "string"
        ? body.error
        : "Failed to submit claim request."
    );
  }

  return {
    message:
      typeof body?.message === "string"
        ? body.message
        : "Claim request submitted for admin verification.",
  };
}

// ─── Reviews ────────────────────────────────────────────────────────

export async function getReviewsByWorkerId(workerId: string): Promise<Review[]> {
  const { data, error } = await supabase
    .from("reviews")
    .select(PUBLIC_REVIEW_COLUMNS)
    .eq("worker_id", workerId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch reviews: ${error.message}`);
  }

  return ((data ?? []) as ReviewRow[]).map(mapReviewRow);
}

export async function hasUserReviewedWorker(workerId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("has_user_reviewed", {
    p_worker_id: workerId,
  });

  if (error) {
    throw new Error(`Failed to check review status: ${error.message}`);
  }

  return Boolean(data);
}

export async function addReview(input: InsertReviewInput): Promise<Review> {
  const parsed = InsertReviewSchema.parse(input);

  if (parsed.hp_website) {
    throw new Error("Invalid submission.");
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in to submit a review.");
  }

  const { data, error } = await supabase
    .from("reviews")
    .insert({
      worker_id: parsed.workerId,
      user_id: user.id,
      author_name: "",
      rating: parsed.rating,
      comment: parsed.comment,
    })
    .select(PUBLIC_REVIEW_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") {
      throw new Error("You have already reviewed this worker.");
    }
    if (error.code === "23503") {
      throw new Error("This worker profile cannot be reviewed right now.");
    }
    throw new Error(`Failed to submit review: ${error.message}`);
  }

  return mapReviewRow(data as ReviewRow);
}
