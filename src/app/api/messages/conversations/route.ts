import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getAuthenticatedContext } from "@/lib/server-auth";
import { StartConversationSchema } from "@/lib/messages-api";
import type { DmConversation } from "@/lib/types";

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
      { error: "Please log in to start a direct message." },
      { status: 401 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = StartConversationSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid conversation request." },
      { status: 400 }
    );
  }

  const { recipientUserId, jobPostId, workerId } = parsed.data;
  if (recipientUserId === auth.user.id) {
    return NextResponse.json(
      { error: "You cannot message yourself." },
      { status: 400 }
    );
  }

  const { data: recipientProfile } = await supabaseAdmin
    .from("profiles")
    .select("id, name, account_type")
    .eq("id", recipientUserId)
    .single();

  if (!recipientProfile) {
    return NextResponse.json({ error: "Recipient not found." }, { status: 404 });
  }

  // Bidirectional block check
  const { data: blocks } = await supabaseAdmin
    .from("user_blocks")
    .select("id")
    .or(
      `and(blocker_id.eq.${auth.user.id},blocked_id.eq.${recipientUserId}),and(blocker_id.eq.${recipientUserId},blocked_id.eq.${auth.user.id})`
    )
    .limit(1);

  if (blocks && blocks.length > 0) {
    return NextResponse.json(
      { error: "Direct messaging is unavailable between these accounts." },
      { status: 403 }
    );
  }

  // Determine customer_id and provider_id cleanly
  let customerId: string;
  let providerId: string;
  let customerName: string;
  let providerName: string;

  if (auth.accountType === "customer" && recipientProfile.account_type === "worker") {
    customerId = auth.user.id;
    customerName = auth.profileName;
    providerId = recipientProfile.id;
    providerName = recipientProfile.name || "Service Provider";
  } else if (
    auth.accountType === "worker" &&
    recipientProfile.account_type === "customer"
  ) {
    customerId = recipientProfile.id;
    customerName = recipientProfile.name || "Customer";
    providerId = auth.user.id;
    providerName = auth.profileName;
  } else if (jobPostId) {
    const { data: post } = await supabaseAdmin
      .from("job_posts")
      .select("author_id, author_name")
      .eq("id", jobPostId)
      .single();
    if (!post) {
      return NextResponse.json({ error: "Job post not found." }, { status: 404 });
    }
    if (post.author_id === auth.user.id) {
      customerId = auth.user.id;
      customerName = auth.profileName;
      providerId = recipientProfile.id;
      providerName = recipientProfile.name || "Service Provider";
    } else {
      customerId = post.author_id;
      customerName = post.author_name || "Customer";
      providerId = auth.user.id;
      providerName = auth.profileName;
    }
  } else {
    customerId = auth.user.id;
    customerName = auth.profileName;
    providerId = recipientProfile.id;
    providerName = recipientProfile.name || "Service Provider";
  }

  // Check existing conversation to prevent duplicates
  let existingQuery = supabaseAdmin
    .from("dm_conversations")
    .select("*")
    .eq("customer_id", customerId)
    .eq("provider_id", providerId);

  if (jobPostId) {
    existingQuery = existingQuery.eq("job_post_id", jobPostId);
  } else {
    existingQuery = existingQuery.is("job_post_id", null);
  }

  const { data: existing } = await existingQuery.maybeSingle();
  if (existing) {
    const conversation: DmConversation = {
      id: existing.id,
      jobPostId: existing.job_post_id ?? null,
      customerId: existing.customer_id,
      providerId: existing.provider_id,
      workerId: existing.worker_id ?? null,
      customerName: existing.customer_name,
      providerName: existing.provider_name,
      lastMessageAt: existing.last_message_at,
      lastMessagePreview: existing.last_message_preview ?? "",
      createdAt: existing.created_at,
    };
    return NextResponse.json({ conversation }, { status: 200 });
  }

  const { data: created, error: createError } = await supabaseAdmin
    .from("dm_conversations")
    .insert({
      job_post_id: jobPostId,
      customer_id: customerId,
      provider_id: providerId,
      worker_id: workerId,
      customer_name: customerName,
      provider_name: providerName,
    })
    .select("*")
    .single();

  if (createError || !created) {
    // Handle concurrent creation race cleanly by querying again
    if (createError?.code === "23505") {
      const { data: raced } = await existingQuery.maybeSingle();
      if (raced) {
        return NextResponse.json({
          conversation: {
            id: raced.id,
            jobPostId: raced.job_post_id ?? null,
            customerId: raced.customer_id,
            providerId: raced.provider_id,
            workerId: raced.worker_id ?? null,
            customerName: raced.customer_name,
            providerName: raced.provider_name,
            lastMessageAt: raced.last_message_at,
            lastMessagePreview: raced.last_message_preview ?? "",
            createdAt: raced.created_at,
          },
        });
      }
    }
    return NextResponse.json(
      { error: "Unable to create conversation right now." },
      { status: 500 }
    );
  }

  const conversation: DmConversation = {
    id: created.id,
    jobPostId: created.job_post_id ?? null,
    customerId: created.customer_id,
    providerId: created.provider_id,
    workerId: created.worker_id ?? null,
    customerName: created.customer_name,
    providerName: created.provider_name,
    lastMessageAt: created.last_message_at,
    lastMessagePreview: created.last_message_preview ?? "",
    createdAt: created.created_at,
  };

  return NextResponse.json({ conversation }, { status: 201 });
}
