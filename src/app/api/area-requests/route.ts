import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const RATE_LIMIT_WINDOW_MINUTES = 60;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const ALLOWED_SOURCE_PAGES = new Set(["/", "/workers"]);
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

export function normalizeAreaLocation(raw: string): {
  display: string;
  normalized: string;
} {
  const display = raw.normalize("NFC").trim().replace(/\s+/g, " ");
  return {
    display,
    normalized: display.toLowerCase(),
  };
}

export const AreaRequestSchema = z.object({
  location: z
    .string()
    .transform((val) => val.normalize("NFC").trim().replace(/\s+/g, " "))
    .refine(
      (val) => {
        const len = [...val].length;
        return len >= 2 && len <= 100 && !CONTROL_CHARS_REGEX.test(val);
      },
      { message: "Please enter a valid area, town, or PIN code (2-100 characters)." }
    ),
  sourcePage: z.string().optional(),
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

function hashAreaRequestIp(ip: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || "workerhub-rate-limit";
  return crypto.createHmac("sha256", secret).update(`area-request:${ip}`).digest("hex");
}

export async function POST(request: NextRequest) {
  let supabaseAdmin;
  try {
    supabaseAdmin = getSupabaseAdmin();
  } catch (err) {
    console.error("[POST /api/area-requests] Configuration error:", err);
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

  const parsedResult = AreaRequestSchema.safeParse(body);
  if (!parsedResult.success) {
    const firstMessage = parsedResult.error.issues[0]?.message || "Invalid location.";
    return NextResponse.json({ error: firstMessage }, { status: 400 });
  }

  const parsed = parsedResult.data;
  if (parsed.hp_website) {
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 });
  }

  const clientIp = extractClientIp(request);
  const ipHash = hashAreaRequestIp(clientIp);
  const { data: allowed, error: rateError } = await supabaseAdmin.rpc(
    "check_and_record_submission",
    {
      p_ip_hash: ipHash,
      p_window_minutes: RATE_LIMIT_WINDOW_MINUTES,
      p_max_attempts: RATE_LIMIT_MAX_ATTEMPTS,
    }
  );

  if (rateError) {
    console.error("[POST /api/area-requests] Rate limit check failed:", rateError);
    return NextResponse.json(
      { error: "Could not save your request. Please try again." },
      { status: 500 }
    );
  }

  if (!allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 }
    );
  }

  const { display, normalized } = normalizeAreaLocation(parsed.location);
  const sourcePage =
    parsed.sourcePage && ALLOWED_SOURCE_PAGES.has(parsed.sourcePage)
      ? parsed.sourcePage
      : "/";

  const { error: insertError } = await supabaseAdmin.from("area_requests").insert({
    location: display,
    normalized_location: normalized,
    source_page: sourcePage,
  });

  if (insertError) {
    console.error("[POST /api/area-requests] Insert failed:", insertError);
    return NextResponse.json(
      { error: "Could not save your request. Please try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ success: true, location: display }, { status: 201 });
}
