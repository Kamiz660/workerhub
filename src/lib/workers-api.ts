/**
 * Workers API - Centralized data access layer for Supabase reads and registration API.
 *
 * Public reads use the anon Supabase client (enforcing RLS + column-level SELECT).
 * Writes go exclusively through POST /api/workers (server-side validation + rate limiting).
 */

import { z } from "zod";
import { supabase } from "@/lib/supabase";
import type { Worker, Review } from "@/lib/types";

export const PUBLIC_WORKER_COLUMNS =
  "id,name,profession,category,rating,reviewCount,location,experience,jobsCompleted,hourlyRate,bio,services,verified,available,phone,image,status,created_at";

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

export const InsertWorkerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be 80 characters or fewer"),
  profession: z.string().trim().max(80, "Profession is too long").optional().default(""),
  category: z.enum(VALID_CATEGORIES, "Select a valid category"),
  location: z
    .string()
    .trim()
    .min(2, "Location is required")
    .max(100, "Location must be 100 characters or fewer"),
  phone: z
    .string()
    .trim()
    .min(10, "Phone number must be at least 10 digits")
    .max(20, "Phone number is too long")
    .regex(/^[+\d\s()-]{10,20}$/, "Phone number contains invalid characters")
    .refine((val) => {
      const numbers = val.replace(/\D/g, "");
      if (numbers.length < 10) return false;
      // Block obvious repeated dummy digits like 9999999999
      if (/^(\d)\1{7,}$/.test(numbers)) return false;
      // Block sequential numbers like 1234567890
      if ("1234567890".includes(numbers) || "0123456789".includes(numbers)) return false;
      return true;
    }, "Please enter a valid phone number"),
  email: z.string().trim().email("Invalid email").or(z.literal("")).optional(),
  hourlyRate: z.number().min(0, "Rate cannot be negative").max(50000).nullable().optional(),
  experience: z.number().min(0).max(60).nullable().optional(),
  bio: z.string().trim().max(500).optional().default(""),
  services: z.array(z.string().trim().max(80)).max(20).optional().default([]),
  image: z.string().optional().default(""),
  hp_website: z.string().optional().default(""),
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

// ─── Queries (Public anon client, RLS + column grants enforced) ─────

export async function getWorkers(): Promise<Worker[]> {
  const { data, error } = await supabase
    .from("workers")
    .select(PUBLIC_WORKER_COLUMNS)
    .order("rating", { ascending: false });

  if (error) throw new Error(`Failed to fetch workers: ${error.message}`);
  return (data ?? []) as Worker[];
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
  return data as Worker;
}

export async function searchWorkers(
  locationQuery: string,
  jobQuery: string
): Promise<Worker[]> {
  let query = supabase.from("workers").select(PUBLIC_WORKER_COLUMNS);

  if (locationQuery.trim()) {
    query = query.ilike("location", `%${locationQuery.trim()}%`);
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
  return (data ?? []) as Worker[];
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

  let response: Response;
  if (avatarFile) {
    const validationError = validateProfilePic(avatarFile);
    if (validationError) throw new Error(validationError);

    const formData = new FormData();
    formData.append("payload", JSON.stringify(parsed));
    formData.append("avatar", avatarFile);

    response = await fetch("/api/workers", {
      method: "POST",
      body: formData,
    });
  } else {
    response = await fetch("/api/workers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
