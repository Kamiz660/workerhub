import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  InsertWorkerSchema,
  isSubmissionTooFast,
  normalizeIndianMobile,
} from "@/lib/workers-api";
import type { Worker } from "@/lib/types";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MINUTES = 60;
const RATE_LIMIT_MAX_ATTEMPTS = 3;
const DUPLICATE_PHONE_WINDOW_MS = 24 * 60 * 60 * 1000;

interface DetectedImage {
  ext: "jpg" | "png" | "webp";
  mime: "image/jpeg" | "image/png" | "image/webp";
}

function detectImageType(buffer: Buffer): DetectedImage | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", mime: "image/webp" };
  }

  return null;
}

export function normalizePhoneDigits(phone: string): string {
  return normalizeIndianMobile(phone);
}

function extractClientIp(request: NextRequest): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) {
    return vercelIp.split(",")[0].trim();
  }
  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp.trim();
  }
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }
  return "unknown";
}

function hashClientIp(ip: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "workerhub-rate-limit";
  return crypto.createHmac("sha256", secret).update(ip).digest("hex");
}

export async function POST(request: NextRequest) {
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch (err) {
    console.error("[POST /api/workers] Configuration error:", err);
    return NextResponse.json(
      { error: "Registration service is temporarily unavailable." },
      { status: 503 }
    );
  }

  let rawPayload: unknown;
  let avatarFile: File | null = null;

  try {
    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const payloadRaw = formData.get("payload");
      if (typeof payloadRaw !== "string") {
        return NextResponse.json({ error: "Invalid submission payload." }, { status: 400 });
      }
      rawPayload = JSON.parse(payloadRaw);
      const fileEntry = formData.get("avatar");
      if (
        fileEntry &&
        typeof fileEntry === "object" &&
        "size" in fileEntry &&
        typeof (fileEntry as Blob).arrayBuffer === "function" &&
        (fileEntry as Blob).size > 0
      ) {
        avatarFile = fileEntry as File;
      }
    } else {
      rawPayload = await request.json();
    }
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsedResult = InsertWorkerSchema.safeParse(rawPayload);
  if (!parsedResult.success) {
    const firstMessage = parsedResult.error.issues[0]?.message || "Invalid input.";
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const parsed = parsedResult.data;

  // Honeypot check
  if (parsed.hp_website) {
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 });
  }

  // Minimum submission time heuristic (3 seconds)
  if (isSubmissionTooFast(parsed.formOpenedAt)) {
    return NextResponse.json(
      { error: "Please take a moment to review your details before submitting." },
      { status: 400 }
    );
  }

  // Atomic persistent IP rate limiting
  const clientIp = extractClientIp(request);
  const ipHash = hashClientIp(clientIp);
  const { data: allowed, error: rateError } = await supabaseAdmin.rpc(
    "check_and_record_submission",
    {
      p_ip_hash: ipHash,
      p_window_minutes: RATE_LIMIT_WINDOW_MINUTES,
      p_max_attempts: RATE_LIMIT_MAX_ATTEMPTS,
    }
  );

  if (rateError) {
    console.error("[POST /api/workers] Rate limit check failed:", rateError);
    return NextResponse.json(
      { error: "Unable to process submission right now. Please try again later." },
      { status: 500 }
    );
  }

  if (!allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please try again later." },
      { status: 429 }
    );
  }

  // Duplicate normalized phone check (24h window or active pending submission)
  const normalizedPhone = normalizePhoneDigits(parsed.phone);
  const cutoffIso = new Date(Date.now() - DUPLICATE_PHONE_WINDOW_MS).toISOString();

  const { data: recentMatch, error: dupError } = await supabaseAdmin
    .from("workers")
    .select("id")
    .eq("normalized_phone", normalizedPhone)
    .or(`status.eq.pending,created_at.gte.${cutoffIso}`)
    .limit(1);

  if (dupError) {
    console.error("[POST /api/workers] Duplicate check failed:", dupError);
    return NextResponse.json(
      { error: "Unable to process submission right now. Please try again later." },
      { status: 500 }
    );
  }

  if (recentMatch && recentMatch.length > 0) {
    return NextResponse.json(
      { error: "Unable to submit right now. Please try again later." },
      { status: 429 }
    );
  }

  // Optional avatar validation & upload via service_role
  let uploadedPath: string | null = null;
  let uploadedImageUrl = "";

  if (avatarFile) {
    if (avatarFile.size > MAX_AVATAR_BYTES) {
      return NextResponse.json(
        { error: "Image must be smaller than 5MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await avatarFile.arrayBuffer());
    const detected = detectImageType(buffer);
    if (!detected) {
      return NextResponse.json(
        { error: "Only valid JPEG, PNG, and WebP images are allowed." },
        { status: 400 }
      );
    }

    const fileName = `${crypto.randomUUID()}.${detected.ext}`;
    const { error: uploadError } = await supabaseAdmin.storage
      .from("avatars")
      .upload(fileName, buffer, {
        contentType: detected.mime,
        upsert: false,
      });

    if (uploadError) {
      console.error("[POST /api/workers] Avatar upload failed:", uploadError);
      return NextResponse.json(
        { error: "Failed to upload profile image. Please try again." },
        { status: 500 }
      );
    }

    uploadedPath = fileName;
    const {
      data: { publicUrl },
    } = supabaseAdmin.storage.from("avatars").getPublicUrl(fileName);
    uploadedImageUrl = publicUrl;
  }

  const profession = parsed.profession
    ? parsed.profession
    : parsed.category.charAt(0).toUpperCase() + parsed.category.slice(1);

  const services =
    parsed.services.length > 0
      ? parsed.services
      : [`General ${profession} Services`];

  // Optional authenticated Service Provider ownership linking
  let authenticatedWorkerUserId: string | null = null;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token) {
      const {
        data: { user: authUser },
      } = await supabaseAdmin.auth.getUser(token);
      if (authUser) {
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("account_type")
          .eq("id", authUser.id)
          .single();

        if (profile?.account_type === "worker") {
          const { data: existingOwned } = await supabaseAdmin
            .from("workers")
            .select("id")
            .eq("user_id", authUser.id)
            .limit(1);

          if (existingOwned && existingOwned.length > 0) {
            return NextResponse.json(
              { error: "Your account already has a worker listing. Edit it from your profile." },
              { status: 409 }
            );
          }
          authenticatedWorkerUserId = authUser.id;
        }
      }
    }
  }

  // Explicit field allowlist (prevents mass assignment; ignores client id/status/verified/rating/counts)
  const insertPayload = {
    name: parsed.name,
    profession,
    category: parsed.category,
    location: parsed.location,
    phone: parsed.phone,
    normalized_phone: normalizedPhone,
    email: parsed.email || null,
    hourlyRate: parsed.hourlyRate ?? null,
    experience: parsed.experience ?? null,
    bio: parsed.bio,
    services,
    image: uploadedImageUrl,
    rating: 0,
    reviewCount: 0,
    jobsCompleted: 0,
    verified: false,
    available: true,
    status: "pending" as const,
    ...(authenticatedWorkerUserId ? { user_id: authenticatedWorkerUserId } : {}),
  };

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("workers")
    .insert(insertPayload)
    .select(
      "id,name,profession,category,rating,reviewCount,location,experience,jobsCompleted,hourlyRate,bio,services,verified,available,image,status"
    )
    .single();

  if (insertError || !inserted) {
    // Clean up orphaned avatar if DB insert failed
    if (uploadedPath) {
      await supabaseAdmin.storage
        .from("avatars")
        .remove([uploadedPath])
        .catch(() => {});
    }

    if (insertError?.code === "23505") {
      return NextResponse.json(
        { error: "Unable to submit right now. Please try again later." },
        { status: 429 }
      );
    }

    console.error("[POST /api/workers] Insert failed:", insertError);
    return NextResponse.json(
      { error: "Failed to submit worker profile. Please try again." },
      { status: 500 }
    );
  }

  const responseWorker: Worker = {
    id: inserted.id,
    name: inserted.name,
    profession: inserted.profession,
    category: inserted.category,
    rating: Number(inserted.rating ?? 0),
    reviewCount: Number(inserted.reviewCount ?? 0),
    location: inserted.location,
    experience: inserted.experience ?? null,
    jobsCompleted: Number(inserted.jobsCompleted ?? 0),
    hourlyRate: inserted.hourlyRate ?? null,
    bio: inserted.bio ?? "",
    services: Array.isArray(inserted.services) ? inserted.services : [],
    status: "pending",
    verified: false,
    available: Boolean(inserted.available ?? true),
    phone: "",
    email: "",
    image: inserted.image ?? "",
  };

  return NextResponse.json({ worker: responseWorker }, { status: 201 });
}
