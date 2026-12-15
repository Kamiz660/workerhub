// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    from: mockFrom,
  }),
}));

import { POST } from "../route";

function createRequest(body: unknown, ip = "203.0.113.10"): NextRequest {
  return new NextRequest("http://localhost:3000/api/removal-requests", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

interface MockDbOptions {
  workerRow?: { id: string; name: string; phone: string } | null;
  workerLookupError?: unknown;
  existingPending?: Array<{ id: string }>;
  duplicateCheckError?: unknown;
  insertError?: unknown;
}

function setupSupabaseMocks(options: MockDbOptions = {}) {
  const insertedPayloads: Array<Record<string, unknown>> = [];

  mockFrom.mockImplementation((table: string) => {
    if (table === "workers") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: options.workerRow ?? null,
              error: options.workerLookupError ?? null,
            }),
          }),
        }),
      };
    }

    if (table === "removal_requests") {
      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                limit: async () => ({
                  data: options.existingPending ?? [],
                  error: options.duplicateCheckError ?? null,
                }),
              }),
            }),
          }),
        }),
        insert: async (payload: Record<string, unknown>) => {
          insertedPayloads.push(payload);
          return { error: options.insertError ?? null };
        },
      };
    }

    throw new Error(`Unexpected table: ${table}`);
  });

  return { insertedPayloads };
}

describe("POST /api/removal-requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: true, error: null });
  });

  it("returns 400 for malformed JSON body", async () => {
    const res = await POST(createRequest("{bad json"));
    expect(res.status).toBe(400);
  });

  it("silently returns 201 and skips DB when honeypot is populated", async () => {
    const res = await POST(
      createRequest({
        workerId: "w26",
        phone: "9846478464",
        hp_website: "https://spam.example",
      })
    );
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ success: true });
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("returns 400 when phone is not a valid 10-digit Indian mobile number", async () => {
    const res = await POST(
      createRequest({
        workerId: "w26",
        phone: "5123456789",
      })
    );
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain("10-digit Indian mobile");
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("returns 429 when rate limit RPC denies the request", async () => {
    mockRpc.mockResolvedValueOnce({ data: false, error: null });

    const res = await POST(
      createRequest({
        workerId: "w26",
        phone: "9846478464",
      })
    );
    expect(res.status).toBe(429);
    expect(mockRpc).toHaveBeenCalledWith(
      "check_and_record_submission",
      expect.objectContaining({
        p_window_minutes: 60,
        p_max_attempts: 5,
      })
    );
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it("returns 404 when target worker is not found in seed data or Supabase", async () => {
    setupSupabaseMocks({ workerRow: null });

    const res = await POST(
      createRequest({
        workerId: "missing-worker-id",
        phone: "9846012345",
      })
    );
    expect(res.status).toBe(404);
  });

  it("matches listed phone for seed worker without exposing match boolean in response", async () => {
    const { insertedPayloads } = setupSupabaseMocks();

    const res = await POST(
      createRequest({
        workerId: "w26",
        phone: "+91 98464 78464",
        details: "Please take down my profile.",
      })
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toEqual({ success: true });
    expect(json).not.toHaveProperty("matches_listed_phone");
    expect(json).not.toHaveProperty("matchesListedPhone");

    expect(insertedPayloads).toHaveLength(1);
    expect(insertedPayloads[0]).toEqual({
      worker_id: "w26",
      worker_name: "Ken Mathew",
      requester_phone: "+91 98464 78464",
      normalized_phone: "9846478464",
      matches_listed_phone: true,
      details: "Please take down my profile.",
      status: "pending",
    });
  });

  it("stores pending request with matches_listed_phone=false when Supabase worker phone differs", async () => {
    const { insertedPayloads } = setupSupabaseMocks({
      workerRow: {
        id: "db-worker-1",
        name: "Sufiyan",
        phone: "9562934686",
      },
    });

    const res = await POST(
      createRequest({
        workerId: "db-worker-1",
        phone: "09846012345",
      })
    );

    expect(res.status).toBe(201);
    expect(insertedPayloads[0]).toEqual({
      worker_id: "db-worker-1",
      worker_name: "Sufiyan",
      requester_phone: "09846012345",
      normalized_phone: "9846012345",
      matches_listed_phone: false,
      details: "",
      status: "pending",
    });
  });

  it("returns 409 when a pending request already exists for the same worker and phone", async () => {
    setupSupabaseMocks({
      existingPending: [{ id: "req-1" }],
    });

    const res = await POST(
      createRequest({
        workerId: "w26",
        phone: "9846478464",
      })
    );

    expect(res.status).toBe(409);
  });
});
