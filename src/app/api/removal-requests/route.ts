import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { workers as seedWorkers } from "@/data/workers";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { normalizeIndianMobile } from "@/lib/contact";

const RATE_LIMIT_WINDOW_MINUTES = 60;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

const RemovalRequestSchema = z.object({
  workerId: z.string().trim().min(1, "Worker ID is required").max(100),
  phone: z.string().trim().min(1, "Phone number is required").max(30),
  details: z
    .string()
    .trim()
    .max(500, "Details must be 500 characters or less")
    .optional()
    .default(""),
  hp_website: z.string().optional().default(""),
});

function extractClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

interface WorkerTarget {
  id: string;
  name: string;
  phone: string;
}

async function resolveWorkerTarget(
  supabaseAdmin: ReturnType<typeof getSupabaseAdmin>,
  workerId: string
): Promise<{ worker: WorkerTarget | null; error: unknown }> {
  const seedMatch = seedWorkers.find((w) => w.id === workerId);
  if (seedMatch) {
    return {
      worker: {
        id: seedMatch.id,
        name: seedMatch.name,
        phone: seedMatch.phone,
      },
      error: null,
    };
  }

  const { data, error } = await supabaseAdmin
    .from("workers")
    .select("id, name, phone")
    .eq("id", workerId)
    .maybeSingle();

  if (error) {
    return { worker: null, error };
  }
  if (!data) {
    return { worker: null, error: null };
  }

  return {
    worker: {
      id: String(data.id),
      name: String(data.name),
      phone: String(data.phone ?? ""),
    },
    error: null,
  };
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const parsed = RemovalRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  // Silently accept honeypot submissions to avoid tipping off bots.
  if (parsed.data.hp_website.trim().length > 0) {
    return NextResponse.json({ success: true }, { status: 201 });
  }

  const normalizedPhone = normalizeIndianMobile(parsed.data.phone);
  if (!INDIAN_MOBILE_REGEX.test(normalizedPhone)) {
    return NextResponse.json(
      { error: "Please enter a valid 10-digit Indian mobile number." },
      { status: 400 }
    );
  }

  let supabaseAdmin: ReturnType<typeof getSupabaseAdmin>;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch (err) {
    console.error("[POST /api/removal-requests] Admin client unavailable:", err);
    return NextResponse.json(
      { error: "Removal request service is not configured." },
      { status: 500 }
    );
  }

  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "workerhub-dev-salt";
  const ipHash = crypto
    .createHmac("sha256", secret)
    .update(`removal-request:${extractClientIp(request)}`)
    .digest("hex");

  const { data: allowed, error: rateLimitError } = await supabaseAdmin.rpc(
    "check_and_record_submission",
    {
      p_ip_hash: ipHash,
      p_window_minutes: RATE_LIMIT_WINDOW_MINUTES,
      p_max_attempts: RATE_LIMIT_MAX_ATTEMPTS,
    }
  );

  if (rateLimitError) {
    console.error("[POST /api/removal-requests] Rate limit RPC error:", rateLimitError);
    return NextResponse.json(
      { error: "Unable to process request right now. Please try again later." },
      { status: 500 }
    );
  }

  if (allowed === false) {
    return NextResponse.json(
      {
        error:
          "Too many removal requests submitted from your connection. Please try again later.",
      },
      { status: 429 }
    );
  }

  const { worker: targetWorker, error: lookupError } = await resolveWorkerTarget(
    supabaseAdmin,
    parsed.data.workerId
  );

  if (lookupError) {
    console.error("[POST /api/removal-requests] Worker lookup error:", lookupError);
    return NextResponse.json(
      { error: "Unable to verify listing right now. Please try again later." },
      { status: 500 }
    );
  }

  if (!targetWorker) {
    return NextResponse.json(
      { error: "Worker profile not found." },
      { status: 404 }
    );
  }

  const listedNormalized = normalizeIndianMobile(targetWorker.phone);
  const matchesListedPhone =
    INDIAN_MOBILE_REGEX.test(listedNormalized) &&
    listedNormalized === normalizedPhone;

  const { data: existingPending, error: duplicateCheckError } = await supabaseAdmin
    .from("removal_requests")
    .select("id")
    .eq("worker_id", targetWorker.id)
    .eq("normalized_phone", normalizedPhone)
    .eq("status", "pending")
    .limit(1);

  if (duplicateCheckError) {
    console.error(
      "[POST /api/removal-requests] Duplicate check error:",
      duplicateCheckError
    );
    return NextResponse.json(
      { error: "Unable to submit removal request right now. Please try again later." },
      { status: 500 }
    );
  }

  if (existingPending && existingPending.length > 0) {
    return NextResponse.json(
      {
        error:
          "A removal request for this profile with this phone number is already pending review.",
      },
      { status: 409 }
    );
  }

  const { error: insertError } = await supabaseAdmin
    .from("removal_requests")
    .insert({
      worker_id: targetWorker.id,
      worker_name: targetWorker.name,
      requester_phone: parsed.data.phone,
      normalized_phone: normalizedPhone,
      matches_listed_phone: matchesListedPhone,
      details: parsed.data.details,
      status: "pending",
    });

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json(
        {
          error:
            "A removal request for this profile with this phone number is already pending review.",
        },
        { status: 409 }
      );
    }

    console.error("[POST /api/removal-requests] Insert error:", insertError);
    return NextResponse.json(
      { error: "Failed to submit removal request. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
