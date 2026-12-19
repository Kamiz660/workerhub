import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  extractRequestIp,
  getAuthenticatedContext,
  hashScopedRateLimitKey,
} from "@/lib/server-auth";
import { SendMessageSchema } from "@/lib/messages-api";
import type { DmMessage } from "@/lib/types";

export async function POST(request: NextRequest) {
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch {
    return NextResponse.json(
      { error: "Messaging service is temporarily unavailable." },
      { status: 503 }
    );
  }

  const auth = await getAuthenticatedContext(request, supabaseAdmin);
  if (!auth) {
    return NextResponse.json(
      { error: "Please log in to send messages." },
      { status: 401 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = SendMessageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid message." },
      { status: 400 }
    );
  }

  const { conversationId, body } = parsed.data;

  // Verify user participates in conversation
  const { data: conversation, error: convError } = await supabaseAdmin
    .from("dm_conversations")
    .select("id, customer_id, provider_id")
    .eq("id", conversationId)
    .single();

  if (convError || !conversation) {
    return NextResponse.json(
      { error: "Conversation not found." },
      { status: 404 }
    );
  }

  if (
    conversation.customer_id !== auth.user.id &&
    conversation.provider_id !== auth.user.id
  ) {
    return NextResponse.json(
      { error: "You do not have access to this conversation." },
      { status: 403 }
    );
  }

  // Bidirectional block check
  const { data: blocks } = await supabaseAdmin
    .from("user_blocks")
    .select("id")
    .or(
      `and(blocker_id.eq.${conversation.customer_id},blocked_id.eq.${conversation.provider_id}),and(blocker_id.eq.${conversation.provider_id},blocked_id.eq.${conversation.customer_id})`
    )
    .limit(1);

  if (blocks && blocks.length > 0) {
    return NextResponse.json(
      { error: "Messaging is blocked for this conversation." },
      { status: 403 }
    );
  }

  // Server-side message rate limiting (30 messages per 10 minutes per user+IP)
  const rateHash = hashScopedRateLimitKey(
    "dm-send",
    `${auth.user.id}:${extractRequestIp(request)}`
  );
  const { data: allowed, error: rateError } = await supabaseAdmin.rpc(
    "check_and_record_submission",
    {
      p_ip_hash: rateHash,
      p_window_minutes: 10,
      p_max_attempts: 30,
    }
  );

  if (rateError) {
    return NextResponse.json(
      { error: "Unable to send message right now." },
      { status: 500 }
    );
  }
  if (!allowed) {
    return NextResponse.json(
      { error: "You are sending messages too fast. Please wait a moment." },
      { status: 429 }
    );
  }

  const { data: inserted, error: insertError } = await supabaseAdmin
    .from("dm_messages")
    .insert({
      conversation_id: conversationId,
      sender_id: auth.user.id,
      body,
    })
    .select("*")
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { error: "Failed to send message." },
      { status: 500 }
    );
  }

  const message: DmMessage = {
    id: inserted.id,
    conversationId: inserted.conversation_id,
    senderId: inserted.sender_id,
    body: inserted.body,
    createdAt: inserted.created_at,
  };

  return NextResponse.json({ message }, { status: 201 });
}
