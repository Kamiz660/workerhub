import { createHash } from "crypto";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_EVENTS = new Set(["ViewContent", "Search", "Contact"]);
const ALLOWED_CUSTOM_KEYS = ["content_name", "content_category", "search_string"] as const;
const MAX_CUSTOM_VALUE_LEN = 80;

function safeDecodeHeader(raw: string | null): string {
  if (!raw) return "";
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

/**
 * Normalize and SHA-256 hash Vercel edge geo headers according to Meta CAPI spec.
 * Returns undefined if unavailable or placeholder so empty fields are never sent.
 */
function normalizeAndHashGeo(
  raw: string | null,
  mode: "alnum" | "country" = "alnum"
): string | undefined {
  const decoded = safeDecodeHeader(raw);
  if (!decoded || decoded.toLowerCase() === "unknown") return undefined;

  const normalized =
    mode === "country"
      ? decoded.toLowerCase().replace(/[^a-z]/g, "")
      : decoded.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

  if (!normalized) return undefined;
  if (mode === "country" && normalized.length !== 2) return undefined;

  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

function isAllowedEventSourceUrl(rawUrl: unknown, requestOrigin: string): rawUrl is string {
  if (typeof rawUrl !== "string" || !rawUrl.trim() || rawUrl.length > 500) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return false;
  }

  const allowedOrigins = new Set<string>([requestOrigin]);
  const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (configuredSiteUrl) {
    try {
      allowedOrigins.add(new URL(configuredSiteUrl).origin);
    } catch {
      // Ignore malformed env
    }
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()) {
    allowedOrigins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.trim()}`);
  }
  if (process.env.VERCEL_URL?.trim()) {
    allowedOrigins.add(`https://${process.env.VERCEL_URL.trim()}`);
  }

  return allowedOrigins.has(parsed.origin);
}

function sanitizeCustomData(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }

  const record = raw as Record<string, unknown>;
  const cleaned: Record<string, string> = {};

  for (const key of ALLOWED_CUSTOM_KEYS) {
    const val = record[key];
    if (typeof val === "string") {
      const trimmed = val.trim().slice(0, MAX_CUSTOM_VALUE_LEN);
      if (trimmed) {
        cleaned[key] = trimmed;
      }
    }
  }

  return cleaned;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { eventName, eventId, customData, eventSourceUrl } = body ?? {};

    if (typeof eventName !== "string" || !ALLOWED_EVENTS.has(eventName)) {
      return NextResponse.json(
        { error: "Invalid eventName" },
        { status: 400 }
      );
    }

    if (typeof eventId !== "string" || !eventId.trim() || eventId.length > 128) {
      return NextResponse.json(
        { error: "Invalid eventId" },
        { status: 400 }
      );
    }

    let validatedSourceUrl: string | undefined;
    if (eventSourceUrl !== undefined) {
      if (!isAllowedEventSourceUrl(eventSourceUrl, request.nextUrl.origin)) {
        return NextResponse.json(
          { error: "Invalid eventSourceUrl" },
          { status: 400 }
        );
      }
      validatedSourceUrl = eventSourceUrl;
    }

    const sanitizedCustomData = sanitizeCustomData(customData);

    const pixelId = process.env.NEXT_PUBLIC_META_PIXEL_ID || "1382744028249618";
    const accessToken = process.env.META_CONVERSIONS_API_TOKEN;

    if (!pixelId || !accessToken) {
      if (process.env.NODE_ENV === "development") {
        console.warn(
          "[Meta CAPI] Skipped: NEXT_PUBLIC_META_PIXEL_ID or META_CONVERSIONS_API_TOKEN is not configured"
        );
      }
      return NextResponse.json({ status: "skipped", reason: "missing_credentials" });
    }

    // Extract client IP gracefully from proxy headers; omit if unavailable
    const forwardedFor = request.headers.get("x-forwarded-for");
    const clientIp = forwardedFor
      ? forwardedFor.split(",")[0].trim()
      : request.headers.get("x-real-ip") || undefined;

    // Extract User-Agent
    const userAgent = request.headers.get("user-agent") || undefined;

    // Treat _fbp and _fbc as optional; only include when present
    const fbp = request.cookies.get("_fbp")?.value;
    const fbc = request.cookies.get("_fbc")?.value;

    // Extract Vercel edge geolocation headers (zero customer PII) and hash per Meta CAPI spec
    const ct = normalizeAndHashGeo(request.headers.get("x-vercel-ip-city"));
    const st = normalizeAndHashGeo(request.headers.get("x-vercel-ip-country-region"));
    const zp = normalizeAndHashGeo(request.headers.get("x-vercel-ip-postal-code"));
    const country = normalizeAndHashGeo(request.headers.get("x-vercel-ip-country"), "country");

    const userData: Record<string, string> = {};
    if (clientIp) userData.client_ip_address = clientIp;
    if (userAgent) userData.client_user_agent = userAgent;
    if (fbp) userData.fbp = fbp;
    if (fbc) userData.fbc = fbc;
    if (ct) userData.ct = ct;
    if (st) userData.st = st;
    if (zp) userData.zp = zp;
    if (country) userData.country = country;

    const eventPayload: Record<string, unknown> = {
      event_name: eventName,
      event_time: Math.floor(Date.now() / 1000),
      event_id: eventId.trim(),
      action_source: "website",
      user_data: userData,
    };

    if (validatedSourceUrl) {
      eventPayload.event_source_url = validatedSourceUrl;
    }

    if (Object.keys(sanitizedCustomData).length > 0) {
      eventPayload.custom_data = sanitizedCustomData;
    }

    const metaRequestBody: Record<string, unknown> = {
      data: [eventPayload],
    };

    if (process.env.META_TEST_EVENT_CODE) {
      metaRequestBody.test_event_code = process.env.META_TEST_EVENT_CODE;
    }

    const response = await fetch(
      `https://graph.facebook.com/v21.0/${pixelId}/events?access_token=${accessToken}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(metaRequestBody),
      }
    );

    const responseData = await response.json();

    if (!response.ok) {
      if (process.env.NODE_ENV === "development") {
        console.error("[Meta CAPI] Error from Meta Graph API:", responseData);
      }
      return NextResponse.json(
        { error: "Meta Graph API error", details: responseData },
        { status: response.status }
      );
    }

    return NextResponse.json({ success: true, eventId: eventId.trim(), metaResponse: responseData });
  } catch (err) {
    if (process.env.NODE_ENV === "development") {
      console.error("[Meta CAPI] Handler error:", err);
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
