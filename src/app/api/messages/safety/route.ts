import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  extractRequestIp,
  getAuthenticatedContext,
  hashScopedRateLimitKey,
} from "@/lib/server-auth";

const SafetyActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("block"),
    targetUserId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("unblock"),
    targetUserId: z.string().uuid(),
  }),
  z.object({
    action: z.literal("report"),
    conversationId: z.string().uuid(),
    reason: z.string().trim().min(5).max(500),
  }),
]);

export async function POST(request: NextRequest) {
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch {
    return NextResponse.json(
      { error: "Safety service is temporarily unavailable." },
      { status: 503 }
    );
  }

  const auth = await getAuthenticatedContext(request, supabaseAdmin);
  if (!auth) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = SafetyActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid safety action." },
      { status: 400 }
    );
  }

  if (parsed.data.action === "block") {
    if (parsed.data.targetUserId === auth.user.id) {
      return NextResponse.json({ error: "Cannot block yourself." }, { status: 400 });
    }
    const { error } = await supabaseAdmin
      .from("user_blocks")
      .upsert(
        {
          blocker_id: auth.user.id,
          blocked_id: parsed.data.targetUserId,
        },
        { onConflict: "blocker_id,blocked_id" }
      );
    if (error) {
      return NextResponse.json({ error: "Failed to block user." }, { status: 500 });
    }
    return NextResponse.json({ blocked: true });
  }

  if (parsed.data.action === "unblock") {
    const { error } = await supabaseAdmin
      .from("user_blocks")
      .delete()
      .eq("blocker_id", auth.user.id)
      .eq("blocked_id", parsed.data.targetUserId);
    if (error) {
      return NextResponse.json({ error: "Failed to unblock user." }, { status: 500 });
    }
    return NextResponse.json({ blocked: false });
  }

  // Report conversation
  const rateHash = hashScopedRateLimitKey(
    "dm-report",
    `${auth.user.id}:${extractRequestIp(request)}`
  );
  const { data: allowed } = await supabaseAdmin.rpc(
    "check_and_record_submission",
    {
      p_ip_hash: rateHash,
      p_window_minutes: 60,
      p_max_attempts: 5,
    }
  );
  if (allowed === false) {
    return NextResponse.json(
      { error: "Too many reports submitted recently." },
      { status: 429 }
    );
  }

  const { data: conv } = await supabaseAdmin
    .from("dm_conversations")
    .select("id, customer_id, provider_id")
    .eq("id", parsed.data.conversationId)
    .single();

  if (
    !conv ||
    (conv.customer_id !== auth.user.id && conv.provider_id !== auth.user.id)
  ) {
    return NextResponse.json(
      { error: "Conversation not found or unauthorized." },
      { status: 403 }
    );
  }

  const reportedUserId =
    conv.customer_id === auth.user.id ? conv.provider_id : conv.customer_id;

  const { error: reportError } = await supabaseAdmin
    .from("conversation_reports")
    .insert({
      conversation_id: conv.id,
      reporter_id: auth.user.id,
      reported_user_id: reportedUserId,
      reason: parsed.data.reason,
      status: "pending",
    });

  if (reportError) {
    return NextResponse.json(
      { error: "Failed to submit report." },
      { status: 500 }
    );
  }

  return NextResponse.json({ reported: true }, { status: 201 });
}
