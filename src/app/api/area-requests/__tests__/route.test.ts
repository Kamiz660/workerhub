// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockRpc = vi.fn();
const mockInsert = vi.fn();
const mockFrom = vi.fn(() => ({ insert: mockInsert }));

vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    from: mockFrom,
  }),
}));

import { POST, normalizeAreaLocation } from "../route";

function makeRequest(body: Record<string, unknown>, ip = "203.0.113.42") {
  return new NextRequest("http://localhost:3000/api/area-requests", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-vercel-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/area-requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockInsert.mockResolvedValue({ error: null });
  });

  it("normalizes whitespace and NFC Unicode cleanly while preserving Malayalam", () => {
    const ml = normalizeAreaLocation("  പിറവം  ");
    expect(ml.display).toBe("പിറവം");
    expect(ml.normalized).toBe("പിറവം");

    const en = normalizeAreaLocation("  Piravom   Town ");
    expect(en.display).toBe("Piravom Town");
    expect(en.normalized).toBe("piravom town");
  });

  it("accepts valid English, Malayalam, and PIN code submissions using area-request rate-limit namespace", async () => {
    const resEn = await POST(makeRequest({ location: "Piravom", sourcePage: "/" }));
    expect(resEn.status).toBe(201);
    expect(mockRpc).toHaveBeenCalledWith(
      "check_and_record_submission",
      expect.objectContaining({
        p_window_minutes: 60,
        p_max_attempts: 5,
      })
    );
    expect(mockInsert).toHaveBeenCalledWith({
      location: "Piravom",
      normalized_location: "piravom",
      source_page: "/",
    });

    const resMl = await POST(makeRequest({ location: "പിറവം" }));
    expect(resMl.status).toBe(201);
    expect(mockInsert).toHaveBeenCalledWith({
      location: "പിറവം",
      normalized_location: "പിറവം",
      source_page: "/",
    });

    const resPin = await POST(makeRequest({ location: "686664" }));
    expect(resPin.status).toBe(201);
  });

  it("rejects empty or 1-character inputs", async () => {
    const res1 = await POST(makeRequest({ location: "   " }));
    expect(res1.status).toBe(400);

    const res2 = await POST(makeRequest({ location: "A" }));
    expect(res2.status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("rejects honeypot triggers", async () => {
    const res = await POST(
      makeRequest({ location: "Piravom", hp_website: "https://bot.invalid" })
    );
    expect(res.status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("returns 429 when rate limit is exceeded", async () => {
    mockRpc.mockResolvedValueOnce({ data: false, error: null });

    const res = await POST(makeRequest({ location: "Piravom" }));
    expect(res.status).toBe(429);
    expect(mockInsert).not.toHaveBeenCalled();
  });
});
