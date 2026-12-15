import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, act, waitFor } from "@testing-library/react";
import { EVENTS } from "@/lib/constants";

const mockAddWorker = vi.fn();

vi.mock("@/lib/workers-api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/workers-api")>();
  return {
    ...actual,
    addWorker: (...args: unknown[]) => mockAddWorker(...args),
  };
});

vi.mock("@/context/language-context", () => ({
  useLanguage: () => ({
    language: "en",
    setLanguage: vi.fn(),
    t: (key: string) => key,
  }),
}));

vi.mock("@/components/shared/auth-dialog", () => ({
  AuthDialog: () => null,
}));

vi.mock("@/lib/pending-submissions", () => ({
  savePendingSubmission: vi.fn(),
}));

import { AddWorkerModal } from "../add-worker-modal";

describe("AddWorkerModal validation and anti-spam timing", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date("2026-12-15T10:00:00Z"));
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function openModalAndFillRequired({
    name = "Arjun Nair",
    phone = "+91 98765 43210",
    location = "Kochi",
  } = {}) {
    render(<AddWorkerModal initialOpen />);

    // Step 1 -> Step 2
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));

    // Step 2: Name & Phone
    fireEvent.change(screen.getByPlaceholderText("form.namePlaceholder"), {
      target: { value: name },
    });
    fireEvent.change(screen.getByPlaceholderText("form.phonePlaceholder"), {
      target: { value: phone },
    });
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));

    // Step 3: Location (only advances if Step 2 passed)
    const locInput = screen.queryByPlaceholderText("form.locationPlaceholder");
    if (locInput) {
      fireEvent.change(locInput, { target: { value: location } });
      fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    }
  }

  it("blocks invalid mobile numbers and vague locations at each step with clear errors", () => {
    openModalAndFillRequired({ name: "Arjun Nair", phone: "19496259353" });
    expect(
      screen.getByText(/Please enter a valid 10-digit Indian mobile number/i)
    ).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("form.locationPlaceholder")).not.toBeInTheDocument();

    // Fix phone and test vague location in Step 3
    fireEvent.change(screen.getByPlaceholderText("form.phonePlaceholder"), {
      target: { value: "9876543210" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));

    const locInput = screen.getByPlaceholderText("form.locationPlaceholder");
    fireEvent.change(locInput, { target: { value: "Kerala" } });
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(
      screen.getByText(/Please enter your town or locality, not just a state or country/i)
    ).toBeInTheDocument();

    // Out-of-state location shows non-blocking warning and allows advancing
    fireEvent.change(locInput, { target: { value: "Chennai" } });
    expect(
      screen.getByText(/WorkerHub currently focuses on Kerala, though you can still submit/i)
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(screen.getByRole("button", { name: /Publish My Listing/i })).toBeInTheDocument();
  });

  it("rejects submissions completed in under 3 seconds and allows submissions at >= 3 seconds", async () => {
    mockAddWorker.mockResolvedValue({
      id: "new-worker-1",
      name: "Arjun Nair",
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
      status: "pending",
      verified: false,
      available: true,
      phone: "",
      email: "",
      image: "",
    });

    openModalAndFillRequired();

    // Under 3s -> blocked before addWorker
    await act(async () => {
      vi.advanceTimersByTime(1500);
      fireEvent.click(screen.getByRole("button", { name: /Publish My Listing/i }));
    });
    expect(
      screen.getByText(/Please take a moment to review your details before publishing/i)
    ).toBeInTheDocument();
    expect(mockAddWorker).not.toHaveBeenCalled();

    // Advance past 3s -> succeeds with normalized phone and formOpenedAt
    await act(async () => {
      vi.advanceTimersByTime(2000);
      fireEvent.click(screen.getByRole("button", { name: /Publish My Listing/i }));
    });

    await waitFor(() => {
      expect(mockAddWorker).toHaveBeenCalledTimes(1);
    });
    expect(mockAddWorker.mock.calls[0][0]).toMatchObject({
      name: "Arjun Nair",
      phone: "9876543210",
      location: "Kochi",
    });
    expect(typeof mockAddWorker.mock.calls[0][0].formOpenedAt).toBe("number");
    expect(EVENTS.OPEN_ADD_WORKER_MODAL).toBeTruthy();
  });
});
