import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const RATE_LIMIT_WINDOW_MINUTES = 60;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export const ContactMessageSchema = z.object({
  contactInfo: z
    .string()
    .transform((val) => val.normalize("NFC").trim().replace(/\s+/g, " "))
    .refine(
      (val) => {
        const len = [...val].length;
        return len >= 3 && len <= 150 && !CONTROL_CHARS_REGEX.test(val);
      },
      { message: "Please enter a valid email or phone number (3-150 characters)." }
    ),
  message: z
    .string()
    .transform((val) => val.normalize("NFC").trim())
    .refine(
      (val) => {
        const len = [...val].length;
        return len >= 5 && len <= 2000 && !CONTROL_CHARS_REGEX.test(val);
      },
      { message: "Please enter a message (5-2000 characters)." }
    ),
  sourcePage: z.string().max(120).optional(),
  hp_website: z.string().optional().default(""),
});

function extractClientIp(request: NextRequest): string {
  const vercelIp = request.headers.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();

  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();

  return "unknown";
}

function hashContactIp(ip: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "workerhub-rate-limit";
  return crypto.createHmac("sha256", secret).update(`contact:${ip}`).digest("hex");
}

export async function POST(request: NextRequest) {
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch (err) {
    console.error("[POST /api/contact] Configuration error:", err);
    return NextResponse.json(
      { error: "Service is temporarily unavailable." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const parsedResult = ContactMessageSchema.safeParse(body);
  if (!parsedResult.success) {
    const firstMessage = parsedResult.error.issues[0]?.message || "Invalid input.";
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const parsed = parsedResult.data;
  if (parsed.hp_website) {
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 });
  }

  const clientIp = extractClientIp(request);
  const ipHash = hashContactIp(clientIp);
  const { data: allowed, error: rateError } = await supabaseAdmin.rpc(
    "check_and_record_submission",
    {
      p_ip_hash: ipHash,
      p_window_minutes: RATE_LIMIT_WINDOW_MINUTES,
      p_max_attempts: RATE_LIMIT_MAX_ATTEMPTS,
    }
  );

  if (rateError) {
    console.error("[POST /api/contact] Rate limit check failed:", rateError);
    return NextResponse.json(
      { error: "Could not send your message. Please try again." },
      { status: 500 }
    );
  }

  if (!allowed) {
    return NextResponse.json(
      { error: "Too many messages sent. Please try again later." },
      { status: 429 }
    );
  }

  const sourcePage =
    parsed.sourcePage && parsed.sourcePage.startsWith("/")
      ? parsed.sourcePage.slice(0, 120)
      : "/";

  const { error: insertError } = await supabaseAdmin.from("contact_messages").insert({
    contact_info: parsed.contactInfo,
    message: parsed.message,
    source_page: sourcePage,
  });

  if (insertError) {
    console.error("[POST /api/contact] Insert failed:", insertError);
    return NextResponse.json(
      { error: "Could not save your message. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true }, { status: 201 });
}
