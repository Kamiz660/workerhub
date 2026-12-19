// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockRpc = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    auth: {
      getUser: (...args: unknown[]) => mockGetUser(...args),
    },
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (...args: unknown[]) => mockFrom(...args),
  }),
}));

import { POST } from "../route";

function makeRequest(body: unknown, token?: string) {
  return new NextRequest("http://localhost/api/workers/w-1/claim", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/workers/[id]/claim", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: true, error: null });
  });

  it("rejects unauthenticated claim requests", async () => {
    const res = await POST(makeRequest({ mode: "check_phone", phone: "9876543210" }), {
      params: Promise.resolve({ id: "w-1" }),
    });
    expect(res.status).toBe(401);
  });

  it("rejects customer accounts trying to claim worker listings", async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: "u-cust" } },
      error: null,
    });
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { name: "Cust", account_type: "customer" } }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await POST(
      makeRequest({ mode: "check_phone", phone: "9876543210" }, "tok"),
      { params: Promise.resolve({ id: "w-1" }) }
    );
    expect(res.status).toBe(403);
  });

  it("atomically links worker listing when OTP phone is confirmed and listing is unclaimed", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "u-worker",
          phone: "+919876543210",
          phone_confirmed_at: "2026-12-18T10:00:00Z",
        },
      },
      error: null,
    });

    const mockMaybeSingle = vi.fn().mockResolvedValue({ data: { id: "w-1" }, error: null });

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { name: "Ravi", account_type: "worker" } }),
            }),
          }),
        };
      }
      if (table === "workers") {
        return {
          select: (cols: string) => {
            if (cols === "id") {
              return {
                eq: () => ({
                  limit: async () => ({ data: [] }),
                }),
              };
            }
            return {
              eq: () => ({
                single: async () => ({
                  data: {
                    id: "w-1",
                    name: "Ravi",
                    phone: "9876543210",
                    normalized_phone: "9876543210",
                    user_id: null,
                  },
                  error: null,
                }),
              }),
            };
          },
          update: () => ({
            eq: () => ({
              is: () => ({
                eq: () => ({
                  select: () => ({
                    maybeSingle: mockMaybeSingle,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await POST(
      makeRequest({ mode: "otp_verify", phone: "9876543210" }, "tok"),
      { params: Promise.resolve({ id: "w-1" }) }
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.workerId).toBe("w-1");
  });

  it("returns 409 conflict if simultaneous claim already linked the worker", async () => {
    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: "u-worker-2",
          phone: "+919876543210",
          phone_confirmed_at: "2026-12-18T10:00:00Z",
        },
      },
      error: null,
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { name: "Ravi 2", account_type: "worker" } }),
            }),
          }),
        };
      }
      if (table === "workers") {
        return {
          select: (cols: string) => {
            if (cols === "id") {
              return { eq: () => ({ limit: async () => ({ data: [] }) }) };
            }
            return {
              eq: () => ({
                single: async () => ({
                  data: {
                    id: "w-1",
                    name: "Ravi",
                    phone: "9876543210",
                    normalized_phone: "9876543210",
                    user_id: null,
                  },
                  error: null,
                }),
              }),
            };
          },
          update: () => ({
            eq: () => ({
              is: () => ({
                eq: () => ({
                  select: () => ({
                    maybeSingle: async () => ({ data: null, error: null }),
                  }),
                }),
              }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await POST(
      makeRequest({ mode: "otp_verify", phone: "9876543210" }, "tok"),
      { params: Promise.resolve({ id: "w-1" }) }
    );

    expect(res.status).toBe(409);
  });
});
