// @vitest-environment node
import { createHash } from "crypto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "../route";

describe("POST /api/meta-capi validation", () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = {
      ...originalEnv,
      NEXT_PUBLIC_META_PIXEL_ID: "1382744028249618",
      META_CONVERSIONS_API_TOKEN: "test-token",
    };
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  it("rejects unknown eventName", async () => {
    const req = new NextRequest("https://workerhub.kazeren.com/api/meta-capi", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        eventName: "Purchase",
        eventId: "evt-1",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("rejects untrusted external eventSourceUrl", async () => {
    const req = new NextRequest("https://workerhub.kazeren.com/api/meta-capi", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        eventName: "ViewContent",
        eventId: "evt-2",
        eventSourceUrl: "https://evil.example/phish",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("allows valid events and strips unallowlisted customData keys", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ events_received: 1 }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const req = new NextRequest("https://workerhub.kazeren.com/api/meta-capi", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        eventName: "Search",
        eventId: "evt-3",
        eventSourceUrl: "https://workerhub.kazeren.com/",
        customData: {
          search_string: "Electrician",
          value: 99999,
          currency: "USD",
          extra_junk: "nope",
        },
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const sentBody = JSON.parse(mockFetch.mock.calls[0][1].body as string);
    expect(sentBody.data[0].custom_data).toEqual({
      search_string: "Electrician",
    });
  });

  it("normalizes and SHA-256 hashes Vercel geo headers while preserving Contact deduplication fields", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ events_received: 1 }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const req = new NextRequest("https://workerhub.kazeren.com/api/meta-capi", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-vercel-ip-city": "Menlo%20Park",
        "x-vercel-ip-country-region": "KL",
        "x-vercel-ip-postal-code": "686 662",
        "x-vercel-ip-country": "IN",
      },
      body: JSON.stringify({
        eventName: "Contact",
        eventId: "evt-geo-1",
        customData: {
          content_name: "phone_call",
          content_category: "electrician",
        },
        eventSourceUrl: "https://workerhub.kazeren.com/",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const sentBody = JSON.parse(mockFetch.mock.calls[0][1].body as string);
    const event = sentBody.data[0];
    const userData = event.user_data;
    const sha = (v: string) => createHash("sha256").update(v, "utf8").digest("hex");

    expect(event.event_name).toBe("Contact");
    expect(event.event_id).toBe("evt-geo-1");
    expect(event.action_source).toBe("website");
    expect(event.custom_data).toEqual({
      content_name: "phone_call",
      content_category: "electrician",
    });

    expect(userData.ct).toBe(sha("menlopark"));
    expect(userData.st).toBe(sha("kl"));
    expect(userData.zp).toBe(sha("686662"));
    expect(userData.country).toBe(sha("in"));
  });

  it("decodes URL-encoded cities with special characters and punctuation cleanly", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ events_received: 1 }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    const req = new NextRequest("https://workerhub.kazeren.com/api/meta-capi", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-vercel-ip-city": "St.%20Jos%C3%A9",
      },
      body: JSON.stringify({
        eventName: "Contact",
        eventId: "evt-geo-city",
        eventSourceUrl: "https://workerhub.kazeren.com/",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const sentBody = JSON.parse(mockFetch.mock.calls[0][1].body as string);
    const sha = (v: string) => createHash("sha256").update(v, "utf8").digest("hex");
    expect(sentBody.data[0].user_data.ct).toBe(sha("stjosé"));
  });

  it("succeeds and omits geo fields when Vercel headers are completely absent or invalid", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ events_received: 1 }),
    });
    global.fetch = mockFetch as unknown as typeof fetch;

    // Completely missing geo headers
    const reqMissing = new NextRequest("https://workerhub.kazeren.com/api/meta-capi", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        eventName: "Contact",
        eventId: "evt-geo-missing",
        eventSourceUrl: "https://workerhub.kazeren.com/",
      }),
    });

    const resMissing = await POST(reqMissing);
    expect(resMissing.status).toBe(200);
    const sentMissing = JSON.parse(mockFetch.mock.calls[0][1].body as string);
    expect(sentMissing.data[0].event_name).toBe("Contact");
    expect(sentMissing.data[0].event_id).toBe("evt-geo-missing");
    expect(sentMissing.data[0].user_data.ct).toBeUndefined();
    expect(sentMissing.data[0].user_data.st).toBeUndefined();
    expect(sentMissing.data[0].user_data.zp).toBeUndefined();
    expect(sentMissing.data[0].user_data.country).toBeUndefined();

    // Placeholder or invalid country format
    const reqInvalid = new NextRequest("https://workerhub.kazeren.com/api/meta-capi", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-vercel-ip-city": "unknown",
        "x-vercel-ip-country": "India",
      },
      body: JSON.stringify({
        eventName: "Contact",
        eventId: "evt-geo-invalid",
        eventSourceUrl: "https://workerhub.kazeren.com/",
      }),
    });

    const resInvalid = await POST(reqInvalid);
    expect(resInvalid.status).toBe(200);
    const sentInvalid = JSON.parse(mockFetch.mock.calls[1][1].body as string);
    expect(sentInvalid.data[0].user_data.ct).toBeUndefined();
    expect(sentInvalid.data[0].user_data.country).toBeUndefined();
  });
});
