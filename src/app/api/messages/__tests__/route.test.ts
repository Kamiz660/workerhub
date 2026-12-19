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

function makeMessageReq(body: unknown, token?: string) {
  return new NextRequest("http://localhost/api/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/messages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: true, error: null });
  });

  it("blocks unauthenticated message sends", async () => {
    const res = await POST(
      makeMessageReq({
        conversationId: "11111111-1111-4111-8111-111111111111",
        body: "Hello",
      })
    );
    expect(res.status).toBe(401);
  });

  it("blocks users who are not participants in the conversation", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "outsider" } }, error: null });
    mockFrom.mockImplementation((table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({ data: { name: "Outsider", account_type: "customer" } }),
            }),
          }),
        };
      }
      if (table === "dm_conversations") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { id: "conv-1", customer_id: "cust-1", provider_id: "prov-1" },
                error: null,
              }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await POST(
      makeMessageReq(
        { conversationId: "11111111-1111-4111-8111-111111111111", body: "Hello" },
        "tok"
      )
    );
    expect(res.status).toBe(403);
  });

  it("blocks sending messages when a user block exists", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "cust-1" } }, error: null });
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
      if (table === "dm_conversations") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { id: "conv-1", customer_id: "cust-1", provider_id: "prov-1" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "user_blocks") {
        return {
          select: () => ({
            or: () => ({
              limit: async () => ({ data: [{ id: "blk-1" }] }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await POST(
      makeMessageReq(
        { conversationId: "11111111-1111-4111-8111-111111111111", body: "Hello" },
        "tok"
      )
    );
    expect(res.status).toBe(403);
  });

  it("enforces server-side rate limit (429)", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "cust-1" } }, error: null });
    mockRpc.mockResolvedValue({ data: false, error: null });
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
      if (table === "dm_conversations") {
        return {
          select: () => ({
            eq: () => ({
              single: async () => ({
                data: { id: "conv-1", customer_id: "cust-1", provider_id: "prov-1" },
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === "user_blocks") {
        return {
          select: () => ({
            or: () => ({
              limit: async () => ({ data: [] }),
            }),
          }),
        };
      }
      return {};
    });

    const res = await POST(
      makeMessageReq(
        { conversationId: "11111111-1111-4111-8111-111111111111", body: "Spam" },
        "tok"
      )
    );
    expect(res.status).toBe(429);
  });
});
