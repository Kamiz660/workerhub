import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Worker, Review } from "@/lib/types";

const mockGetReviewsByWorkerId = vi.fn();
const mockHasUserReviewedWorker = vi.fn();
const mockSubmitReview = vi.fn();
let mockUser: { id: string; email: string; name: string; role: "user" } | null = null;

vi.mock("@/services/workers", () => ({
  getReviewsByWorkerId: (...args: unknown[]) => mockGetReviewsByWorkerId(...args),
  hasUserReviewedWorker: (...args: unknown[]) => mockHasUserReviewedWorker(...args),
  submitReview: (...args: unknown[]) => mockSubmitReview(...args),
}));

vi.mock("@/context/auth-context", () => ({
  useAuth: () => ({
    user: mockUser,
    loading: false,
    login: vi.fn(),
    signup: vi.fn(),
    logout: vi.fn(),
  }),
}));

vi.mock("@/context/language-context", () => ({
  useLanguage: () => ({
    language: "en",
    setLanguage: vi.fn(),
    t: (key: string) => key,
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
  }),
}));

vi.mock("@/lib/meta-tracker", () => ({
  trackMetaConversion: vi.fn(),
}));

import { WorkerProfileClient } from "@/features/workers/components/worker-profile-client";

const sampleWorker: Worker = {
  id: "w25",
  name: "Vishnu Sajeevan",
  profession: "Electrician & Plumber",
  category: "electrician",
  rating: 0,
  reviewCount: 0,
  location: "Koothattukulam",
  experience: 7,
  jobsCompleted: 0,
  hourlyRate: null,
  bio: "Experienced electrician and plumber.",
  services: ["House Wiring & Repairs"],
  verified: true,
  available: true,
  phone: "+91 95269 48845",
  image: "",
};

describe("WorkerProfileClient Reviews", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUser = null;
    mockGetReviewsByWorkerId.mockResolvedValue([]);
    mockHasUserReviewedWorker.mockResolvedValue(false);
  });

  it("shows login prompt for guests and hides the review form", async () => {
    render(<WorkerProfileClient initialWorker={sampleWorker} initialReviews={[]} />);

    expect(screen.getByText("Log in to leave reviews")).toBeInTheDocument();
    expect(document.getElementById("review-form")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(mockGetReviewsByWorkerId).toHaveBeenCalledWith("w25");
    });
  });

  it("renders error banner with retry instead of empty state when loading reviews fails", async () => {
    mockGetReviewsByWorkerId.mockRejectedValueOnce(new Error("DB offline"));

    render(
      <WorkerProfileClient
        initialWorker={sampleWorker}
        initialReviews={[]}
        initialReviewsError={true}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("Could not load reviews right now.")).toBeInTheDocument();
    });
    expect(screen.queryByText("No customer reviews published yet.")).not.toBeInTheDocument();

    const loadedReviews: Review[] = [
      {
        id: "rev-1",
        workerId: "w25",
        author: "Meera",
        rating: 5,
        comment: "Fast and dependable plumbing fix.",
        date: "2026-12-10T10:00:00Z",
      },
    ];
    mockGetReviewsByWorkerId.mockResolvedValueOnce(loadedReviews);

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(screen.getByText("Meera")).toBeInTheDocument();
    });
  });

  it("allows logged-in user to submit a review and updates list and rating", async () => {
    mockUser = { id: "u1", email: "arun@example.com", name: "Arun", role: "user" };
    mockSubmitReview.mockResolvedValue({
      id: "rev-2",
      workerId: "w25",
      author: "Arun",
      rating: 4,
      comment: "Very neat wiring repair and fair pricing.",
      date: "2026-12-10T11:00:00Z",
    });

    const user = userEvent.setup();
    render(<WorkerProfileClient initialWorker={sampleWorker} initialReviews={[]} />);

    await waitFor(() => {
      expect(mockHasUserReviewedWorker).toHaveBeenCalledWith("w25");
    });

    await user.click(screen.getByRole("button", { name: "Rate 4 stars" }));
    fireEvent.change(screen.getByLabelText("Review comment"), {
      target: { value: "Very neat wiring repair and fair pricing." },
    });
    await user.click(screen.getByRole("button", { name: "Submit Review" }));

    await waitFor(() => {
      expect(mockSubmitReview).toHaveBeenCalledWith({
        workerId: "w25",
        rating: 4,
        comment: "Very neat wiring repair and fair pricing.",
        hp_website: "",
      });
    });

    expect(screen.getByText("Thank you! Your review has been published.")).toBeInTheDocument();
    expect(screen.getByText("Arun")).toBeInTheDocument();
    expect(screen.getByText("4.0")).toBeInTheDocument();
  });

  it("shows already-reviewed message when user has previously reviewed the worker", async () => {
    mockUser = { id: "u1", email: "arun@example.com", name: "Arun", role: "user" };
    mockHasUserReviewedWorker.mockResolvedValue(true);

    render(<WorkerProfileClient initialWorker={sampleWorker} initialReviews={[]} />);

    await waitFor(() => {
      expect(
        screen.getByText("You have already reviewed this worker.")
      ).toBeInTheDocument();
    });
    expect(document.getElementById("review-form")).not.toBeInTheDocument();
  });

  it("opens Request removal modal and shows owner-only notice when user selects No", async () => {
    const user = userEvent.setup();
    render(<WorkerProfileClient initialWorker={sampleWorker} initialReviews={[]} />);

    const mobileRemovalBtn = document.getElementById("mobile-request-removal-btn");
    const desktopRemovalBtn = document.getElementById("desktop-request-removal-btn");
    expect(mobileRemovalBtn).toBeInTheDocument();
    expect(desktopRemovalBtn).toBeInTheDocument();

    await user.click(desktopRemovalBtn!);
    expect(screen.getByText("Is this your profile?")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "No" }));
    expect(
      screen.getByText("Only the profile owner can request removal.")
    ).toBeInTheDocument();
    expect(screen.queryByText(/report wrong info/i)).not.toBeInTheDocument();

    const footerCloseBtn = screen
      .getAllByRole("button", { name: "Close" })
      .find((el) => el.getAttribute("data-slot") === "button");
    expect(footerCloseBtn).toBeDefined();
    await user.click(footerCloseBtn!);
    await waitFor(() => {
      expect(
        screen.queryByText("Only the profile owner can request removal.")
      ).not.toBeInTheDocument();
    });
  });

  it("validates phone number and submits removal request when user selects Yes", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    try {
      render(<WorkerProfileClient initialWorker={sampleWorker} initialReviews={[]} />);

      await user.click(document.getElementById("mobile-request-removal-btn")!);
      await user.click(screen.getByRole("button", { name: "Yes" }));

      const phoneInput = screen.getByLabelText(/phone number/i);
      await user.type(phoneInput, "12345");
      await user.click(screen.getByRole("button", { name: "Submit request" }));

      expect(
        screen.getByText("Please enter a valid 10-digit Indian mobile number.")
      ).toBeInTheDocument();
      expect(fetchMock).not.toHaveBeenCalled();

      await user.clear(phoneInput);
      await user.type(phoneInput, "+91 98460 12345");
      await user.type(
        screen.getByLabelText(/details/i),
        "No longer taking new work"
      );
      await user.click(screen.getByRole("button", { name: "Submit request" }));

      await waitFor(() => {
        expect(screen.getByText("Request received")).toBeInTheDocument();
      });

      expect(fetchMock).toHaveBeenCalledWith(
        "/api/removal-requests",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            workerId: "w25",
            phone: "+91 98460 12345",
            details: "No longer taking new work",
            hp_website: "",
          }),
        })
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
