import { z } from "zod";
import { supabase } from "@/lib/supabase";
import {
  VALID_CATEGORIES,
  containsPromotionalLink,
  containsRepeatedCharSpam,
  isVagueLocation,
} from "@/lib/workers-api";
import type {
  JobPost,
  JobReply,
  JobStatus,
  JobUrgency,
  WorkerCategory,
} from "@/lib/types";

export const CreateJobPostSchema = z.object({
  title: z
    .string()
    .trim()
    .min(5, "Title must be at least 5 characters")
    .max(140, "Title must be 140 characters or fewer")
    .refine(
      (val) => !containsPromotionalLink(val) && !containsRepeatedCharSpam(val),
      "Title cannot contain links or repeated-character spam"
    ),
  description: z
    .string()
    .trim()
    .min(10, "Please describe the job in at least 10 characters")
    .max(2000, "Description must be 2000 characters or fewer")
    .refine(
      (val) => !containsPromotionalLink(val) && !containsRepeatedCharSpam(val),
      "Description cannot contain links or repeated-character spam"
    ),
  category: z.enum(VALID_CATEGORIES),
  location: z
    .string()
    .trim()
    .min(2, "Location is required")
    .max(100, "Location is too long")
    .refine(
      (val) => !isVagueLocation(val),
      "Please enter a town or locality, not just a state or country"
    ),
  budgetText: z.string().trim().max(80).optional().default(""),
  urgency: z.enum(["normal", "urgent", "flexible"]).optional().default("normal"),
});

export type CreateJobPostInput = z.infer<typeof CreateJobPostSchema>;

export const CreateJobReplySchema = z.object({
  postId: z.string().uuid("Invalid job post ID"),
  parentReplyId: z.string().uuid().nullable().optional().default(null),
  body: z
    .string()
    .trim()
    .min(2, "Reply must be at least 2 characters")
    .max(1500, "Reply must be 1500 characters or fewer")
    .refine(
      (val) => !containsPromotionalLink(val) && !containsRepeatedCharSpam(val),
      "Reply cannot contain external links or repeated-character spam"
    ),
  estimateText: z.string().trim().max(80).optional().default(""),
});

export type CreateJobReplyInput = z.infer<typeof CreateJobReplySchema>;

interface JobPostRow {
  id: string;
  author_id: string;
  author_name: string;
  title: string;
  description: string;
  category: WorkerCategory;
  location: string;
  budget_text: string;
  urgency: JobUrgency;
  status: JobStatus;
  reply_count: number;
  created_at: string;
  updated_at: string;
}

interface JobReplyRow {
  id: string;
  post_id: string;
  parent_reply_id: string | null;
  author_id: string;
  author_role: "customer" | "worker";
  worker_id: string | null;
  author_name: string;
  body: string;
  estimate_text: string;
  created_at: string;
}

function mapJobPostRow(row: JobPostRow): JobPost {
  return {
    id: row.id,
    authorId: row.author_id,
    authorName: row.author_name,
    title: row.title,
    description: row.description,
    category: row.category,
    location: row.location,
    budgetText: row.budget_text ?? "",
    urgency: row.urgency ?? "normal",
    status: row.status ?? "open",
    replyCount: Number(row.reply_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapJobReplyRow(row: JobReplyRow): JobReply {
  return {
    id: row.id,
    postId: row.post_id,
    parentReplyId: row.parent_reply_id ?? null,
    authorId: row.author_id,
    authorRole: row.author_role,
    workerId: row.worker_id ?? null,
    authorName: row.author_name,
    body: row.body,
    estimateText: row.estimate_text ?? "",
    createdAt: row.created_at,
  };
}

export async function getJobPosts(filters?: {
  category?: string;
  location?: string;
  status?: "open" | "closed" | "all";
}): Promise<JobPost[]> {
  let query = supabase
    .from("job_posts")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (filters?.category && filters.category !== "all") {
    query = query.eq("category", filters.category);
  }
  if (filters?.location && filters.location.trim()) {
    query = query.ilike("location", `%${filters.location.trim()}%`);
  }
  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch job posts: ${error.message}`);
  }
  return ((data ?? []) as JobPostRow[]).map(mapJobPostRow);
}

export async function getJobPostById(id: string): Promise<JobPost | null> {
  const { data, error } = await supabase
    .from("job_posts")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return mapJobPostRow(data as JobPostRow);
}

export async function getJobReplies(postId: string): Promise<JobReply[]> {
  const { data, error } = await supabase
    .from("job_replies")
    .select("*")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to fetch replies: ${error.message}`);
  }
  return ((data ?? []) as JobReplyRow[]).map(mapJobReplyRow);
}

export async function createJobPost(input: CreateJobPostInput): Promise<JobPost> {
  const parsed = CreateJobPostSchema.parse(input);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in as a Customer to post a job.");
  }

  const { data, error } = await supabase
    .from("job_posts")
    .insert({
      author_id: user.id,
      title: parsed.title,
      description: parsed.description,
      category: parsed.category,
      location: parsed.location,
      budget_text: parsed.budgetText,
      urgency: parsed.urgency,
    })
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "42501") {
      throw new Error("Only Customer accounts can post jobs.");
    }
    throw new Error(error?.message || "Failed to publish job post.");
  }

  return mapJobPostRow(data as JobPostRow);
}

export async function updateJobPostStatus(
  postId: string,
  status: JobStatus
): Promise<JobPost> {
  const { data, error } = await supabase
    .from("job_posts")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", postId)
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to update job post status.");
  }

  return mapJobPostRow(data as JobPostRow);
}

export async function deleteJobPost(postId: string): Promise<void> {
  const { error } = await supabase.from("job_posts").delete().eq("id", postId);
  if (error) {
    throw new Error(error.message || "Failed to delete job post.");
  }
}

export async function createJobReply(
  input: CreateJobReplyInput
): Promise<JobReply> {
  const parsed = CreateJobReplySchema.parse(input);
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in to reply.");
  }

  const { data, error } = await supabase
    .from("job_replies")
    .insert({
      post_id: parsed.postId,
      parent_reply_id: parsed.parentReplyId,
      author_id: user.id,
      body: parsed.body,
      estimate_text: parsed.estimateText,
    })
    .select("*")
    .single();

  if (error || !data) {
    if (error?.code === "42501") {
      throw new Error(
        parsed.parentReplyId
          ? "Only the job poster or a Service Provider can reply in this thread."
          : "Only Service Provider accounts can reply directly to job posts."
      );
    }
    throw new Error(error?.message || "Failed to post reply.");
  }

  return mapJobReplyRow(data as JobReplyRow);
}

export async function getMyJobPosts(userId: string): Promise<JobPost[]> {
  const { data, error } = await supabase
    .from("job_posts")
    .select("*")
    .eq("author_id", userId)
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  return ((data ?? []) as JobPostRow[]).map(mapJobPostRow);
}

export async function getMyJobReplies(userId: string): Promise<JobReply[]> {
  const { data, error } = await supabase
    .from("job_replies")
    .select("*")
    .eq("author_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new Error(error.message);
  return ((data ?? []) as JobReplyRow[]).map(mapJobReplyRow);
}
