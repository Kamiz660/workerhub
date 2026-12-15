import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  getSiteUrl,
  getQualifyingTradeLocationPairs,
  buildOrganizationJsonLd,
  buildWorkerJsonLd,
  buildLandingPageJsonLd,
  MIN_WORKERS_FOR_LANDING_PAGE,
  safeJsonLdStringify,
} from "@/lib/seo";
import { SUPPORT_EMAIL } from "@/lib/constants";
import { workers as seedWorkers } from "@/data/workers";
import type { Worker } from "@/lib/types";

describe("SEO utilities and guardrails", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    delete process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    delete process.env.VERCEL_URL;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("throws loudly in production when no canonical site URL is configured", () => {
    process.env = { ...process.env, NODE_ENV: "production" };
    expect(() => getSiteUrl()).toThrow(/NEXT_PUBLIC_SITE_URL/);
  });

  it("returns normalized NEXT_PUBLIC_SITE_URL in production without trailing slash", () => {
    process.env = {
      ...process.env,
      NODE_ENV: "production",
      NEXT_PUBLIC_SITE_URL: "https://workerhub.in/",
    };
    expect(getSiteUrl()).toBe("https://workerhub.in");
  });

  it("allows localhost fallback only outside production", () => {
    process.env = { ...process.env, NODE_ENV: "development" };
    expect(getSiteUrl()).toBe("http://localhost:3000");
  });

  it("excludes empty or below-threshold trade/location pairs", () => {
    const qualifying = getQualifyingTradeLocationPairs(seedWorkers);

    expect(MIN_WORKERS_FOR_LANDING_PAGE).toBe(2);
    // Koothattukulam electricians (4) and plumbers (2) qualify
    const slugs = qualifying.map((q) => `${q.trade.slug}/${q.locationSlug}`);
    expect(slugs).toContain("electricians/koothattukulam");
    expect(slugs).toContain("plumbers/koothattukulam");
    // Empty combinations must not be generated
    expect(slugs).not.toContain("carpenters/piravom");
    expect(slugs).not.toContain("electricians/piravom");
  });

  it("omits fabricated aggregateRating and streetAddress in worker JSON-LD", () => {
    const zeroRatedWorker: Worker = seedWorkers.find(
      (w) => w.category === "electrician"
    )!;
    const jsonLd = buildWorkerJsonLd(zeroRatedWorker, "https://workerhub.in");

    expect(jsonLd["@type"]).toBe("Electrician");
    expect(jsonLd.name).toBe(zeroRatedWorker.name);
    expect(jsonLd.telephone).toBe(zeroRatedWorker.phone);
    expect(jsonLd.aggregateRating).toBeUndefined();
    expect(jsonLd.address).toBeUndefined();
  });

  it("includes aggregateRating only when rating and reviewCount are positive", () => {
    const reviewedWorker: Worker = {
      ...seedWorkers[0],
      rating: 4.8,
      reviewCount: 12,
    };
    const jsonLd = buildWorkerJsonLd(reviewedWorker, "https://workerhub.in");

    expect(jsonLd.aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.8,
      reviewCount: 12,
      bestRating: 5,
      worstRating: 1,
    });
  });

  it("includes official contact email in Organization JSON-LD", () => {
    const jsonLd = buildOrganizationJsonLd("https://workerhub.kazeren.com");
    expect(jsonLd["@type"]).toBe("Organization");
    expect(jsonLd.email).toBe(SUPPORT_EMAIL);
  });

  it("builds ItemList JSON-LD referencing only real workers", () => {
    const qualifying = getQualifyingTradeLocationPairs(seedWorkers);
    const electricians = qualifying.find(
      (q) => q.trade.slug === "electricians" && q.locationSlug === "koothattukulam"
    )!;
    const jsonLd = buildLandingPageJsonLd(electricians, "https://workerhub.in");

    expect(jsonLd["@type"]).toBe("CollectionPage");
    expect(jsonLd.url).toBe("https://workerhub.in/services/electricians/koothattukulam");
    expect(jsonLd.mainEntity.numberOfItems).toBe(electricians.workers.length);
  });
});

describe("Server worker data strict production failure handling", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
    vi.restoreAllMocks();
  });

  it("throws in strict production mode when Supabase fails instead of serving seed fallback", async () => {
    process.env = {
      ...process.env,
      NODE_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "real-anon-key",
    };

    vi.doMock("@/lib/workers-api", () => ({
      getWorkers: vi.fn().mockRejectedValue(new Error("Network failure")),
      getWorkerById: vi.fn().mockRejectedValue(new Error("Network failure")),
    }));

    const { getAllWorkersServer, getWorkerByIdServer } = await import(
      "@/services/workers-server"
    );

    await expect(getAllWorkersServer(true)).rejects.toThrow(
      /Failed to load production worker dataset from Supabase/
    );
    await expect(getWorkerByIdServer("w25", true)).rejects.toThrow(
      /Failed to load worker "w25" from Supabase in production/
    );
  });

  it("escapes < as \\u003c in JSON-LD serialization to prevent </script> XSS", () => {
    const serialized = safeJsonLdStringify({
      name: "Bob</script><script>alert(1)</script>",
    });
    expect(serialized).not.toContain("</script>");
    expect(serialized).toContain("\\u003c/script>");
  });
});
