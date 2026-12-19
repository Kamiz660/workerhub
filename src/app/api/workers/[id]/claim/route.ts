import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  extractRequestIp,
  getAuthenticatedContext,
  hashScopedRateLimitKey,
} from "@/lib/server-auth";
import { normalizeIndianMobile } from "@/lib/workers-api";

const ClaimActionSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("check_phone"),
    phone: z.string().trim().min(10).max(20),
  }),
  z.object({
    mode: z.literal("otp_verify"),
    phone: z.string().trim().min(10).max(20),
  }),
  z.object({
    mode: z.literal("admin_request"),
    phone: z.string().trim().min(10).max(20),
    details: z.string().trim().max(500).optional().default(""),
  }),
]);

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Worker ID is required." }, { status: 400 });
  }

  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch {
    return NextResponse.json(
      { error: "Claim service is temporarily unavailable." },
      { status: 503 }
    );
  }

  const auth = await getAuthenticatedContext(request, supabaseAdmin);
  if (!auth) {
    return NextResponse.json(
      { error: "Please log in to claim a worker profile." },
      { status: 401 }
    );
  }

  if (auth.accountType !== "worker") {
    return NextResponse.json(
      { error: "Only Service Provider accounts can claim a worker listing." },
      { status: 403 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = ClaimActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid claim request." },
      { status: 400 }
    );
  }

  const normalizedInputPhone = normalizeIndianMobile(parsed.data.phone);
  if (!/^[6-9]\d{9}$/.test(normalizedInputPhone)) {
    return NextResponse.json(
      { error: "Please enter a valid 10-digit Indian mobile number." },
      { status: 400 }
    );
  }

  // Rate limit claim attempts per user + IP
  const ipHash = hashScopedRateLimitKey(
    "claim-request",
    `${auth.user.id}:${extractRequestIp(request)}`
  );
  const { data: allowed, error: rateError } = await supabaseAdmin.rpc(
    "check_and_record_submission",
    {
      p_ip_hash: ipHash,
      p_window_minutes: 60,
      p_max_attempts: 8,
    }
  );
  if (rateError) {
    return NextResponse.json(
      { error: "Unable to verify request right now." },
      { status: 500 }
    );
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "Too many claim attempts. Please try again later." },
      { status: 429 }
    );
  }

  // Check caller does not already own a listing
  const { data: alreadyOwned } = await supabaseAdmin
    .from("workers")
    .select("id")
    .eq("user_id", auth.user.id)
    .limit(1);

  if (alreadyOwned && alreadyOwned.length > 0) {
    return NextResponse.json(
      { error: "Your account already owns a worker listing." },
      { status: 409 }
    );
  }

  // Look up target worker listing
  const { data: targetWorker, error: workerError } = await supabaseAdmin
    .from("workers")
    .select("id, name, phone, normalized_phone, user_id")
    .eq("id", id)
    .single();

  if (workerError || !targetWorker) {
    return NextResponse.json(
      { error: "This listing cannot be claimed online. Please request admin assistance." },
      { status: 404 }
    );
  }

  if (targetWorker.user_id) {
    return NextResponse.json(
      {
        error: "This worker listing has already been claimed by an account.",
        alreadyClaimed: true,
      },
      { status: 409 }
    );
  }

  const storedNormalizedPhone = normalizeIndianMobile(
    targetWorker.normalized_phone || targetWorker.phone || ""
  );
  const phoneMatches =
    Boolean(storedNormalizedPhone) && storedNormalizedPhone === normalizedInputPhone;

  if (parsed.data.mode === "check_phone") {
    return NextResponse.json({
      matches: phoneMatches,
      alreadyClaimed: false,
    });
  }

  if (parsed.data.mode === "otp_verify") {
    if (!phoneMatches) {
      return NextResponse.json(
        {
          error:
            "Phone number does not match the listing. Use the admin-assisted claim option below.",
        },
        { status: 403 }
      );
    }

    const verifiedAuthPhone = normalizeIndianMobile(auth.user.phone || "");
    const hasConfirmedPhone =
      Boolean(auth.user.phone_confirmed_at) &&
      verifiedAuthPhone === normalizedInputPhone;

    if (!hasConfirmedPhone) {
      return NextResponse.json(
        { error: "Phone OTP verification is not confirmed for this number yet." },
        { status: 403 }
      );
    }

    // Atomic conditional UPDATE guarded by user_id IS NULL + normalized_phone + unique index
    const { data: claimedRow, error: claimError } = await supabaseAdmin
      .from("workers")
      .update({ user_id: auth.user.id })
      .eq("id", id)
      .is("user_id", null)
      .eq("normalized_phone", storedNormalizedPhone)
      .select("id")
      .maybeSingle();

    if (claimError) {
      if (claimError.code === "23505") {
        return NextResponse.json(
          { error: "Your account already owns a worker listing." },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { error: "Failed to link listing. Please try again." },
        { status: 500 }
      );
    }

    if (!claimedRow) {
      return NextResponse.json(
        { error: "This listing was just claimed by another account." },
        { status: 409 }
      );
    }

    return NextResponse.json({ workerId: claimedRow.id }, { status: 200 });
  }

  // Fallback: admin_request
  const { error: insertError } = await supabaseAdmin.from("claim_requests").insert({
    worker_id: targetWorker.id,
    worker_name: targetWorker.name,
    user_id: auth.user.id,
    requester_phone: parsed.data.phone,
    normalized_phone: normalizedInputPhone,
    matches_listed_phone: phoneMatches,
    details: parsed.data.details,
    status: "pending",
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json(
        { error: "You already have a pending claim request for this listing." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "Failed to submit claim request. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      message:
        "Claim request received. An admin will verify your phone number and link your account shortly.",
    },
    { status: 201 }
  );
}
