import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getUser: vi.fn(),
    },
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

import { supabase } from "@/lib/supabase";
import {
  PUBLIC_REVIEW_COLUMNS,
  InsertReviewSchema,
  getReviewsByWorkerId,
  hasUserReviewedWorker,
  addReview,
} from "@/lib/workers-api";

describe("Reviews DAL (workers-api)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("PUBLIC_REVIEW_COLUMNS excludes user_id and PII", () => {
    expect(PUBLIC_REVIEW_COLUMNS).not.toContain("user_id");
    expect(PUBLIC_REVIEW_COLUMNS).not.toContain("email");
    expect(PUBLIC_REVIEW_COLUMNS).toBe(
      "id,worker_id,author_name,rating,comment,created_at"
    );
  });

  it("InsertReviewSchema validates rating bounds and comment length", () => {
    expect(
      InsertReviewSchema.safeParse({
        workerId: "w25",
        rating: 5,
        comment: "Punctual and clean wiring work at home.",
      }).success
    ).toBe(true);

    expect(
      InsertReviewSchema.safeParse({
        workerId: "w25",
        rating: 0,
        comment: "Valid comment length here.",
      }).success
    ).toBe(false);

    expect(
      InsertReviewSchema.safeParse({
        workerId: "w25",
        rating: 4,
        comment: "Too short",
      }).success
    ).toBe(false);
  });

  it("getReviewsByWorkerId selects only public columns and maps rows", async () => {
    const orderMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: "rev-1",
          worker_id: "w25",
          author_name: "Arun",
          rating: 5,
          comment: "Quick response and neat electrical repair.",
          created_at: "2026-12-10T10:00:00Z",
        },
      ],
      error: null,
    });
    const eqMock = vi.fn(() => ({ order: orderMock }));
    const selectMock = vi.fn(() => ({ eq: eqMock }));
    vi.mocked(supabase.from).mockReturnValue({
      select: selectMock,
    } as unknown as ReturnType<typeof supabase.from>);

    const result = await getReviewsByWorkerId("w25");

    expect(supabase.from).toHaveBeenCalledWith("reviews");
    expect(selectMock).toHaveBeenCalledWith(PUBLIC_REVIEW_COLUMNS);
    expect(result).toEqual([
      {
        id: "rev-1",
        workerId: "w25",
        author: "Arun",
        rating: 5,
        comment: "Quick response and neat electrical repair.",
        date: "2026-12-10T10:00:00Z",
      },
    ]);
  });

  it("getReviewsByWorkerId throws on Supabase error instead of returning []", async () => {
    const orderMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "connection refused" },
    });
    const eqMock = vi.fn(() => ({ order: orderMock }));
    const selectMock = vi.fn(() => ({ eq: eqMock }));
    vi.mocked(supabase.from).mockReturnValue({
      select: selectMock,
    } as unknown as ReturnType<typeof supabase.from>);

    await expect(getReviewsByWorkerId("w25")).rejects.toThrow(
      "Failed to fetch reviews: connection refused"
    );
  });

  it("addReview rejects honeypot submissions", async () => {
    await expect(
      addReview({
        workerId: "w25",
        rating: 5,
        comment: "Great electrician and fast work.",
        hp_website: "https://spam.example",
      })
    ).rejects.toThrow("Invalid submission.");

    expect(supabase.auth.getUser).not.toHaveBeenCalled();
  });

  it("addReview rejects unauthenticated users", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: null },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>);

    await expect(
      addReview({
        workerId: "w25",
        rating: 5,
        comment: "Great electrician and fast work.",
        hp_website: "",
      })
    ).rejects.toThrow("Please log in to submit a review.");
  });

  it("addReview inserts with user.id, selects public columns, and maps duplicate 23505 error", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>);

    const singleMock = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "23505", message: "duplicate key" },
    });
    const selectMock = vi.fn(() => ({ single: singleMock }));
    const insertMock = vi.fn(() => ({ select: selectMock }));
    vi.mocked(supabase.from).mockReturnValue({
      insert: insertMock,
    } as unknown as ReturnType<typeof supabase.from>);

    await expect(
      addReview({
        workerId: "w25",
        rating: 4,
        comment: "Reliable and polite work.",
        hp_website: "",
      })
    ).rejects.toThrow("You have already reviewed this worker.");

    expect(insertMock).toHaveBeenCalledWith({
      worker_id: "w25",
      user_id: "user-1",
      author_name: "",
      rating: 4,
      comment: "Reliable and polite work.",
    });
    expect(selectMock).toHaveBeenCalledWith(PUBLIC_REVIEW_COLUMNS);
  });

  it("addReview maps invalid worker_id 23503 error", async () => {
    vi.mocked(supabase.auth.getUser).mockResolvedValue({
      data: { user: { id: "user-1" } },
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>);

    const singleMock = vi.fn().mockResolvedValue({
      data: null,
      error: { code: "23503", message: "Invalid or unapproved worker_id" },
    });
    const selectMock = vi.fn(() => ({ single: singleMock }));
    const insertMock = vi.fn(() => ({ select: selectMock }));
    vi.mocked(supabase.from).mockReturnValue({
      insert: insertMock,
    } as unknown as ReturnType<typeof supabase.from>);

    await expect(
      addReview({
        workerId: "unknown-id",
        rating: 4,
        comment: "Reliable and polite work.",
        hp_website: "",
      })
    ).rejects.toThrow("This worker profile cannot be reviewed right now.");
  });

  it("hasUserReviewedWorker delegates to has_user_reviewed RPC", async () => {
    vi.mocked(supabase.rpc).mockResolvedValue({
      data: true,
      error: null,
    } as unknown as Awaited<ReturnType<typeof supabase.rpc>>);

    const reviewed = await hasUserReviewedWorker("w25");

    expect(supabase.rpc).toHaveBeenCalledWith("has_user_reviewed", {
      p_worker_id: "w25",
    });
    expect(reviewed).toBe(true);
  });
});
