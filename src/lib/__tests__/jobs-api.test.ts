import { describe, it, expect } from "vitest";
import { CreateJobPostSchema, CreateJobReplySchema } from "../jobs-api";

describe("jobs-api validation schemas", () => {
  it("accepts valid customer job post", () => {
    const result = CreateJobPostSchema.safeParse({
      title: "Fix kitchen sink leak",
      description: "Water is dripping under the kitchen sink pipe since morning.",
      category: "plumber",
      location: "Koothattukulam",
      budgetText: "₹500 - ₹900",
      urgency: "urgent",
    });

    expect(result.success).toBe(true);
  });

  it("blocks promotional links and vague locations in job posts", () => {
    expect(
      CreateJobPostSchema.safeParse({
        title: "Need plumber today",
        description: "Visit https://spam.example.com for details on the repair job.",
        category: "plumber",
        location: "Koothattukulam",
      }).success
    ).toBe(false);

    expect(
      CreateJobPostSchema.safeParse({
        title: "Need plumber today",
        description: "Water pipe leaking near the bathroom.",
        category: "plumber",
        location: "Kerala",
      }).success
    ).toBe(false);
  });

  it("validates job replies and blocks external links", () => {
    expect(
      CreateJobReplySchema.safeParse({
        postId: "11111111-1111-4111-8111-111111111111",
        body: "Available this afternoon, 8 years plumbing experience.",
        estimateText: "₹400 visit",
      }).success
    ).toBe(true);

    expect(
      CreateJobReplySchema.safeParse({
        postId: "11111111-1111-4111-8111-111111111111",
        body: "Message me at wa.me/919876543210",
      }).success
    ).toBe(false);
  });
});
