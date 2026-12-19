import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { getAccessToken } from "@/features/auth/auth-service";
import type { DmConversation, DmMessage } from "@/lib/types";

export const StartConversationSchema = z.object({
  recipientUserId: z.string().uuid("Invalid recipient user"),
  jobPostId: z.string().uuid().nullable().optional().default(null),
  workerId: z.string().trim().max(100).nullable().optional().default(null),
});

export const SendMessageSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation"),
  body: z
    .string()
    .trim()
    .min(1, "Message cannot be empty")
    .max(2000, "Message must be 2000 characters or fewer"),
});

export const ReportConversationSchema = z.object({
  conversationId: z.string().uuid("Invalid conversation"),
  reason: z
    .string()
    .trim()
    .min(5, "Please describe the reason in at least 5 characters")
    .max(500, "Reason must be 500 characters or fewer"),
});

interface DmConversationRow {
  id: string;
  job_post_id: string | null;
  customer_id: string;
  provider_id: string;
  worker_id: string | null;
  customer_name: string;
  provider_name: string;
  last_message_at: string;
  last_message_preview: string;
  created_at: string;
}

interface DmMessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

function mapConversationRow(row: DmConversationRow): DmConversation {
  return {
    id: row.id,
    jobPostId: row.job_post_id ?? null,
    customerId: row.customer_id,
    providerId: row.provider_id,
    workerId: row.worker_id ?? null,
    customerName: row.customer_name,
    providerName: row.provider_name,
    lastMessageAt: row.last_message_at,
    lastMessagePreview: row.last_message_preview ?? "",
    createdAt: row.created_at,
  };
}

function mapMessageRow(row: DmMessageRow): DmMessage {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    body: row.body,
    createdAt: row.created_at,
  };
}

export async function getConversations(): Promise<DmConversation[]> {
  const { data, error } = await supabase
    .from("dm_conversations")
    .select("*")
    .order("last_message_at", { ascending: false });

  if (error) {
    throw new Error(`Failed to load conversations: ${error.message}`);
  }
  return ((data ?? []) as DmConversationRow[]).map(mapConversationRow);
}

export async function getConversationById(
  id: string
): Promise<DmConversation | null> {
  const { data, error } = await supabase
    .from("dm_conversations")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) return null;
  return mapConversationRow(data as DmConversationRow);
}

export async function getConversationMessages(
  conversationId: string
): Promise<DmMessage[]> {
  const { data, error } = await supabase
    .from("dm_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true });

  if (error) {
    throw new Error(`Failed to load messages: ${error.message}`);
  }
  return ((data ?? []) as DmMessageRow[]).map(mapMessageRow);
}

export async function getBlockedUserIds(): Promise<Set<string>> {
  const { data, error } = await supabase
    .from("user_blocks")
    .select("blocked_id");

  if (error || !data) return new Set();
  return new Set(
    (data as Array<{ blocked_id: string }>).map((row) => row.blocked_id)
  );
}

export async function startOrOpenConversation(
  input: z.input<typeof StartConversationSchema>
): Promise<DmConversation> {
  const parsed = StartConversationSchema.parse(input);
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Please log in to send direct messages.");
  }

  const response = await fetch("/api/messages/conversations", {
    method: "POST",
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
        : "Unable to start conversation."
    );
  }

  return body.conversation as DmConversation;
}

export async function sendDirectMessage(
  input: z.infer<typeof SendMessageSchema>
): Promise<DmMessage> {
  const parsed = SendMessageSchema.parse(input);
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Please log in to send messages.");
  }

  const response = await fetch("/api/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(parsed),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body?.error === "string" ? body.error : "Failed to send message."
    );
  }

  return body.message as DmMessage;
}

export async function toggleUserBlock(
  targetUserId: string,
  action: "block" | "unblock"
): Promise<void> {
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Please log in to manage blocked users.");
  }

  const response = await fetch("/api/messages/safety", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action, targetUserId }),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body?.error === "string" ? body.error : "Safety action failed."
    );
  }
}

export async function reportConversation(
  conversationId: string,
  reason: string
): Promise<void> {
  const parsed = ReportConversationSchema.parse({ conversationId, reason });
  const token = await getAccessToken();
  if (!token) {
    throw new Error("Please log in to report a conversation.");
  }

  const response = await fetch("/api/messages/safety", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      action: "report",
      conversationId: parsed.conversationId,
      reason: parsed.reason,
    }),
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof body?.error === "string" ? body.error : "Could not submit report."
    );
  }
}
