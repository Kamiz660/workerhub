// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockRpc = vi.fn();
const mockFrom = vi.fn();
const mockUpload = vi.fn();
const mockGetPublicUrl = vi.fn();
const mockRemove = vi.fn();

vi.mock("@/lib/supabase-admin", () => ({
  getSupabaseAdmin: () => ({
    rpc: mockRpc,
    from: mockFrom,
    storage: {
      from: () => ({
        upload: mockUpload,
        getPublicUrl: mockGetPublicUrl,
        remove: mockRemove,
      }),
    },
  }),
}));

import { POST, normalizePhoneDigits } from "../route";

function makeJsonRequest(body: Record<string, unknown>, ip = "203.0.113.10") {
  return new NextRequest("http://localhost:3000/api/workers", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-vercel-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/workers security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRpc.mockResolvedValue({ data: true, error: null });
    mockUpload.mockResolvedValue({ error: null });
    mockGetPublicUrl.mockReturnValue({
      data: { publicUrl: "https://example.supabase.co/storage/v1/object/public/avatars/test.png" },
    });
    mockRemove.mockResolvedValue({ error: null });
  });

  it("normalizes Indian phone numbers to last 10 digits", () => {
    expect(normalizePhoneDigits("+91 95269 48845")).toBe("9526948845");
    expect(normalizePhoneDigits("09526948845")).toBe("9526948845");
    expect(normalizePhoneDigits("9526948845")).toBe("9526948845");
  });

  it("blocks mass assignment and forces pending, unverified, zeroed defaults", async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: {
        id: "db-uuid-1",
        name: "Test Worker",
        profession: "Electrician",
        category: "electrician",
        rating: 0,
        reviewCount: 0,
        location: "Koothattukulam",
        experience: null,
        jobsCompleted: 0,
        hourlyRate: null,
        bio: "",
        services: ["General Electrician Services"],
        verified: false,
        available: true,
        image: "",
        status: "pending",
      },
      error: null,
    });
    const mockInsertSelect = vi.fn(() => ({ single: mockSingle }));
    const mockInsert = vi.fn((_payload: Record<string, unknown>) => ({
      select: mockInsertSelect,
    }));
    const mockDupLimit = vi.fn().mockResolvedValue({ data: [], error: null });
    const mockDupOr = vi.fn(() => ({ limit: mockDupLimit }));
    const mockDupEq = vi.fn(() => ({ or: mockDupOr }));
    const mockDupSelect = vi.fn(() => ({ eq: mockDupEq }));

    mockFrom.mockImplementation(() => ({
      select: mockDupSelect,
      insert: mockInsert,
    }));

    const req = makeJsonRequest({
      id: "attacker-id",
      name: "Arjun Nair",
      phone: "+91 98470 12345",
      category: "electrician",
      location: "Koothattukulam",
      status: "approved",
      verified: true,
      rating: 5,
      reviewCount: 1000,
      jobsCompleted: 500,
      created_at: "2020-01-01T00:00:00Z",
    });

    const res = await POST(req);
    expect(res.status).toBe(201);

    const insertedObj = mockInsert.mock.calls[0][0];
    expect(insertedObj.id).toBeUndefined();
    expect(insertedObj.created_at).toBeUndefined();
    expect(insertedObj.status).toBe("pending");
    expect(insertedObj.verified).toBe(false);
    expect(insertedObj.rating).toBe(0);
    expect(insertedObj.reviewCount).toBe(0);
    expect(insertedObj.jobsCompleted).toBe(0);
    expect(insertedObj.phone).toBe("9847012345");
    expect(insertedObj.normalized_phone).toBe("9847012345");

    const json = await res.json();
    expect(json.worker.status).toBe("pending");
    expect(json.worker.verified).toBe(false);
    expect(json.worker.phone).toBe("");
    expect(json.worker.email).toBe("");
  });

  it("rejects honeypot submissions", async () => {
    const req = makeJsonRequest({
      name: "Spam Bot",
      phone: "9847012345",
      category: "plumber",
      location: "Koothattukulam",
      hp_website: "https://spam.invalid",
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("rejects dummy sequential/repeated phone numbers", async () => {
    const req = makeJsonRequest({
      name: "Dummy Phone",
      phone: "9999999999",
      category: "plumber",
      location: "Koothattukulam",
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("rejects phone numbers containing alphabetic characters", async () => {
    const req = makeJsonRequest({
      name: "Bad Phone",
      phone: "abc9847012345",
      category: "plumber",
      location: "Koothattukulam",
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("accepts formatted phone numbers up to 20 characters", async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: {
        id: "db-uuid-2",
        name: "Formatted Phone",
        profession: "Plumber",
        category: "plumber",
        rating: 0,
        reviewCount: 0,
        location: "Koothattukulam",
        experience: null,
        jobsCompleted: 0,
        hourlyRate: null,
        bio: "",
        services: ["General Plumber Services"],
        verified: false,
        available: true,
        image: "",
        status: "pending",
      },
      error: null,
    });
    const mockInsertSelect = vi.fn(() => ({ single: mockSingle }));
    const mockInsert = vi.fn(() => ({ select: mockInsertSelect }));
    const mockDupLimit = vi.fn().mockResolvedValue({ data: [], error: null });
    const mockDupOr = vi.fn(() => ({ limit: mockDupLimit }));
    const mockDupEq = vi.fn(() => ({ or: mockDupOr }));
    const mockDupSelect = vi.fn(() => ({ eq: mockDupEq }));
    mockFrom.mockImplementation(() => ({
      select: mockDupSelect,
      insert: mockInsert,
    }));

    const req = makeJsonRequest({
      name: "Formatted Phone",
      phone: "+91 (98470) 12345",
      category: "plumber",
      location: "Koothattukulam",
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
  });

  it("returns 429 when atomic IP rate limit is exceeded", async () => {
    mockRpc.mockResolvedValueOnce({ data: false, error: null });

    const req = makeJsonRequest({
      name: "Rapid User",
      phone: "9847012345",
      category: "electrician",
      location: "Koothattukulam",
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
  });

  it("blocks duplicate normalized phone numbers with a generic message", async () => {
    const mockDupLimit = vi.fn().mockResolvedValue({ data: [{ id: "existing" }], error: null });
    const mockDupOr = vi.fn(() => ({ limit: mockDupLimit }));
    const mockDupEq = vi.fn(() => ({ or: mockDupOr }));
    const mockDupSelect = vi.fn(() => ({ eq: mockDupEq }));
    mockFrom.mockImplementation(() => ({ select: mockDupSelect }));

    const req = makeJsonRequest({
      name: "Duplicate User",
      phone: "+91 98470 12345",
      category: "electrician",
      location: "Koothattukulam",
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
    const json = await res.json();
    expect(json.error).toBe("Unable to submit right now. Please try again later.");
  });

  it("rejects spoofed MIME image uploads whose magic bytes are not JPEG/PNG/WebP", async () => {
    const mockDupLimit = vi.fn().mockResolvedValue({ data: [], error: null });
    const mockDupOr = vi.fn(() => ({ limit: mockDupLimit }));
    const mockDupEq = vi.fn(() => ({ or: mockDupOr }));
    const mockDupSelect = vi.fn(() => ({ eq: mockDupEq }));
    mockFrom.mockImplementation(() => ({ select: mockDupSelect }));

    const formData = new FormData();
    formData.append(
      "payload",
      JSON.stringify({
        name: "Image Tester",
        phone: "9847012345",
        category: "electrician",
        location: "Koothattukulam",
      })
    );
    const fakeJpeg = new File([Buffer.from("<script>alert(1)</script>")], "evil.jpg", {
      type: "image/jpeg",
    });
    formData.append("avatar", fakeJpeg);

    const req = new NextRequest("http://localhost:3000/api/workers", {
      method: "POST",
      headers: { "x-vercel-forwarded-for": "203.0.113.11" },
      body: formData,
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it("cleans up uploaded avatar if database insert fails", async () => {
    const mockSingle = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "23505", message: "duplicate key" },
    });
    const mockInsertSelect = vi.fn(() => ({ single: mockSingle }));
    const mockInsert = vi.fn((_payload: Record<string, unknown>) => ({
      select: mockInsertSelect,
    }));
    const mockDupLimit = vi.fn().mockResolvedValue({ data: [], error: null });
    const mockDupOr = vi.fn(() => ({ limit: mockDupLimit }));
    const mockDupEq = vi.fn(() => ({ or: mockDupOr }));
    const mockDupSelect = vi.fn(() => ({ eq: mockDupEq }));
    mockFrom.mockImplementation(() => ({
      select: mockDupSelect,
      insert: mockInsert,
    }));

    const pngHeader = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const formData = new FormData();
    formData.append(
      "payload",
      JSON.stringify({
        name: "Avatar Cleanup",
        phone: "9847012345",
        category: "electrician",
        location: "Koothattukulam",
      })
    );
    formData.append("avatar", new File([pngHeader], "photo.png", { type: "image/png" }));

    const req = new NextRequest("http://localhost:3000/api/workers", {
      method: "POST",
      headers: { "x-vercel-forwarded-for": "203.0.113.12" },
      body: formData,
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
    expect(mockUpload).toHaveBeenCalledTimes(1);
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid Indian mobile numbers and normalizes 0/+91/91 prefixes on direct API calls", async () => {
    const invalidRes = await POST(
      makeJsonRequest({
        name: "Suresh Babu",
        phone: "19496259353",
        category: "electrician",
        location: "Kochi",
      })
    );
    expect(invalidRes.status).toBe(400);

    const lowStartRes = await POST(
      makeJsonRequest({
        name: "Suresh Babu",
        phone: "5876543210",
        category: "electrician",
        location: "Kochi",
      })
    );
    expect(lowStartRes.status).toBe(400);

    const mockSingle = vi.fn().mockResolvedValue({
      data: {
        id: "db-uuid-3",
        name: "Suresh Babu",
        profession: "Electrician",
        category: "electrician",
        rating: 0,
        reviewCount: 0,
        location: "Kochi",
        experience: null,
        jobsCompleted: 0,
        hourlyRate: null,
        bio: "",
        services: ["General Electrician Services"],
        verified: false,
        available: true,
        image: "",
        status: "pending",
      },
      error: null,
    });
    const mockInsert = vi.fn((_payload: Record<string, unknown>) => ({
      select: vi.fn(() => ({ single: mockSingle })),
    }));
    mockFrom.mockImplementation(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          or: vi.fn(() => ({ limit: vi.fn().mockResolvedValue({ data: [], error: null }) })),
        })),
      })),
      insert: mockInsert,
    }));

    const validRes = await POST(
      makeJsonRequest({
        name: "Suresh Babu",
        phone: "09876543210",
        category: "electrician",
        location: "Kochi",
        formOpenedAt: Date.now() - 4000,
      })
    );
    expect(validRes.status).toBe(201);
    expect(mockInsert.mock.calls[0][0].phone).toBe("9876543210");
    expect(mockInsert.mock.calls[0][0].normalized_phone).toBe("9876543210");
  });

  it("rejects links, repeated-char spam, placeholder/numeric names, vague locations, and <3s submissions on direct API calls", async () => {
    const cases = [
      {
        name: "Test Worker",
        phone: "9876543210",
        category: "electrician",
        location: "Kochi",
      },
      {
        name: "Ravi 123",
        phone: "9876543210",
        category: "electrician",
        location: "Kochi",
      },
      {
        name: "Suresh Babu",
        phone: "9876543210",
        category: "electrician",
        location: "Kerala",
      },
      {
        name: "Suresh Babu",
        phone: "9876543210",
        category: "electrician",
        location: "Kochi",
        profession: "AB",
      },
      {
        name: "Suresh Babu",
        phone: "9876543210",
        category: "electrician",
        location: "Kochi",
        bio: "Visit https://spam.example.com now",
      },
      {
        name: "Suresh Babu",
        phone: "9876543210",
        category: "electrician",
        location: "Kochi",
        services: ["Wiring wa.me/919876543210"],
      },
      {
        name: "Suresh Babu",
        phone: "9876543210",
        category: "electrician",
        location: "Kochi",
        bio: "Best work aaaa",
      },
      {
        name: "Suresh Babu",
        phone: "9876543210",
        category: "electrician",
        location: "Kochi",
        formOpenedAt: Date.now() - 1000,
      },
    ];

    for (const body of cases) {
      const res = await POST(makeJsonRequest(body));
      expect(res.status).toBe(400);
    }
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
