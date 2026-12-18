// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockRpc = vi.fn();
const mockInsert = vi.fn();

vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: vi.fn(() => ({
    rpc: mockRpc,
    from: vi.fn(() => ({
      insert: mockInsert,
    })),
  })),
}));

import { POST } from "@/app/api/contact/route";

function makeRequest(body: unknown) {
  return new NextRequest("http://localhost:3000/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-real-ip": "203.0.113.5" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/contact", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockInsert.mockResolvedValue({ error: null });
  });

  it("saves a valid contact message to Supabase and returns 201", async () => {
    const res = await POST(
      makeRequest({
        contactInfo: "user@example.com",
        message: "Need help updating my phone number.",
        sourcePage: "/workers",
      })
    );

    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ success: true });
    expect(mockRpc).toHaveBeenCalledWith(
      "check_and_record_submission",
      expect.objectContaining({
        p_window_minutes: 60,
        p_max_attempts: 5,
      })
    );
    expect(mockInsert).toHaveBeenCalledWith({
      contact_info: "user@example.com",
      message: "Need help updating my phone number.",
      source_page: "/workers",
    });
  });

  it("rejects honeypot submissions with 400", async () => {
    const res = await POST(
      makeRequest({
        contactInfo: "user@example.com",
        message: "Legit looking message",
        hp_website: "https://spam.example",
      })
    );

    expect(res.status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("rejects invalid contactInfo or short message with 400", async () => {
    const res = await POST(
      makeRequest({
        contactInfo: "ab",
        message: "hi",
      })
    );

    expect(res.status).toBe(400);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("returns 429 when rate limit is exceeded", async () => {
    mockRpc.mockResolvedValueOnce({ data: false, error: null });

    const res = await POST(
      makeRequest({
        contactInfo: "9876543210",
        message: "Please add our town soon.",
      })
    );

    expect(res.status).toBe(429);
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("returns 500 when Supabase insert fails", async () => {
    mockInsert.mockResolvedValueOnce({ error: { message: "db error" } });

    const res = await POST(
      makeRequest({
        contactInfo: "9876543210",
        message: "Please add our town soon.",
      })
    );

    expect(res.status).toBe(500);
  });
});
