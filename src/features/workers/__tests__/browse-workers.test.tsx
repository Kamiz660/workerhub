import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import type { Worker } from "@/lib/types";

// Mock worker service BEFORE importing components
vi.mock("@/services/workers", () => ({
  getWorkerById: vi.fn((id: string) =>
    Promise.resolve({
      id: id || "w1",
      name: "Rajesh Kumar",
      profession: "Master Electrician",
      category: "electrician",
      rating: 4.9,
      reviewCount: 127,
      location: "Koothattukulam",
      experience: 12,
      jobsCompleted: 340,
      hourlyRate: 500,
      bio: "Licensed electrician with over 12 years of experience.",
      services: ["House Wiring", "Panel Upgrades"],
      verified: true,
      available: true,
      phone: "+91 94970 12345",
      email: "rajesh.k@email.com",
      image: "",
    })
  ),
  getReviewsByWorkerId: vi.fn(() => Promise.resolve([])),
  getCategories: vi.fn(() => []),
}));

// Mock LanguageContext
vi.mock("@/context/language-context", () => ({
  useLanguage: () => ({
    language: "en",
    setLanguage: vi.fn(),
    t: (key: string) => {
      const translations: Record<string, string> = {
        "results.title": "Available Workers",
        "results.countSingular": "Worker",
        "results.countPlural": "Workers",
        "results.clearFilters": "Clear Filters",
        "results.noResults": "No workers found",
        "results.noResultsDesc": "Try selecting another location or category.",
        "results.tailCardTitle": "List Your Service",
        "common.alwaysFree": "Always Free",
        "common.loading": "Loading...",
        "card.experience": "years exp",
        "card.callNow": "Call Now",
        "card.whatsapp": "WhatsApp",
        "card.verified": "Verified",
        "card.availableNow": "Available",
      };
      return translations[key] || key;
    },
  }),
}));

// Mock useRouter for Next.js navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    back: vi.fn(),
  }),
}));

// Mock AuthContext
vi.mock("@/context/auth-context", () => ({
  useAuth: () => ({
    user: null,
    loading: false,
    logout: vi.fn(),
  }),
}));

import { WorkerResults } from "@/features/home/components/worker-results";
import { WorkerCard } from "@/components/workers/worker-card";
import { WorkerProfileClient } from "@/features/workers/components/worker-profile-client";
import { WorkersDirectoryClient } from "@/features/workers/components/workers-directory-client";
import { ACTIVE_TOWNS, matchesLocationFilter } from "@/lib/constants";
import { workers as mockWorkersData } from "@/data/mock-workers";

describe("Feature 004: Browse Workers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. Worker cards render correctly", () => {
    const sampleWorker: Worker = mockWorkersData[0]; // Ken Mathew

    render(<WorkerCard worker={sampleWorker} />);

    expect(screen.getByText("Ken Mathew")).toBeInTheDocument();
    expect(screen.getByText("Electrician & Plumber")).toBeInTheDocument();
    expect(screen.getByText("Koothattukulam · Nearby areas")).toBeInTheDocument();
    expect(screen.getByText("Phone & Identity Verified")).toBeInTheDocument();
  });

  it("2. Search filters workers by location or job query", () => {
    const filteredWorkers = mockWorkersData.filter(
      (w) => w.location === "Koothattukulam" && w.name.includes("Ken")
    );

    render(
      <WorkerResults
        workers={filteredWorkers}
        locationQuery="Koothattukulam"
        jobQuery=""
        onClearFilters={vi.fn()}
      />
    );

    expect(screen.getByText("Ken Mathew")).toBeInTheDocument();
    expect(screen.queryByText("Sajeev P K")).not.toBeInTheDocument();
  });

  it("3. Category filters workers correctly", () => {
    const plumberWorkers = mockWorkersData.filter(
      (w) => w.category === "plumber"
    );

    render(
      <WorkerResults
        workers={plumberWorkers}
        locationQuery="Koothattukulam"
        jobQuery="plumber"
        onClearFilters={vi.fn()}
      />
    );

    // Should render Ken Mathew (Plumber & Electrician)
    expect(screen.getByText("Ken Mathew")).toBeInTheDocument();
    // Should NOT render Sajeev P K when filtered by category=plumber
    expect(screen.queryByText("Sajeev P K")).not.toBeInTheDocument();
  });

  it("4. Empty state is displayed when no workers match filters", () => {
    render(
      <WorkerResults
        workers={[]}
        locationQuery="NonExistentLocation"
        jobQuery="Astronaut"
        onClearFilters={vi.fn()}
      />
    );

    expect(screen.getByText("No workers found")).toBeInTheDocument();
    expect(screen.getByText("Try selecting another location or category.")).toBeInTheDocument();
  });

  it("5. Worker profile page opens and renders details", async () => {
    const sampleWorker: Worker = {
      id: "w1",
      name: "Rajesh Kumar",
      profession: "Master Electrician",
      category: "electrician",
      rating: 4.9,
      reviewCount: 127,
      location: "Koothattukulam",
      experience: 12,
      jobsCompleted: 340,
      hourlyRate: 500,
      bio: "Licensed electrician with over 12 years of experience.",
      services: ["House Wiring", "Panel Upgrades"],
      verified: true,
      available: true,
      phone: "+91 94970 12345",
      email: "rajesh.k@email.com",
      image: "",
    };

    render(<WorkerProfileClient initialWorker={sampleWorker} initialReviews={[]} />);

    expect(screen.getByText("Rajesh Kumar")).toBeInTheDocument();
    expect(screen.getByText("Electrician")).toBeInTheDocument();
    expect(screen.getByText("House Wiring")).toBeInTheDocument();
    expect(screen.getByText("Panel Upgrades")).toBeInTheDocument();
  });

  it("6. Hides Phone & Identity Verified when worker.verified is false and shows Under Review when pending", () => {
    const unverifiedWorker: Worker = {
      ...mockWorkersData[0],
      id: "unverified-1",
      verified: false,
      status: "approved",
    };
    const { rerender } = render(<WorkerCard worker={unverifiedWorker} />);

    expect(screen.queryByText("Phone & Identity Verified")).not.toBeInTheDocument();

    const pendingWorker: Worker = {
      ...unverifiedWorker,
      id: "pending-1",
      status: "pending",
      phone: "",
    };
    rerender(<WorkerCard worker={pendingWorker} />);

    expect(screen.getByText("Under Review · Visible only to you")).toBeInTheDocument();
    expect(screen.queryByText("Phone & Identity Verified")).not.toBeInTheDocument();
  });

  it("7. Normalizes Thiruvananthapuram variants and district locations without separate filters", () => {
    const activeTownValues: string[] = ACTIVE_TOWNS.map((t) => t.value);
    expect(activeTownValues).toContain("Thiruvananthapuram");
    expect(activeTownValues).not.toContain("Peyad");
    expect(activeTownValues).not.toContain("Thiruvathapuram");

    expect(matchesLocationFilter("Thiruvananthapuram", "Thiruvananthapuram")).toBe(true);
    expect(matchesLocationFilter("Thiruvathapuram", "Thiruvananthapuram")).toBe(true);
    expect(matchesLocationFilter("PEYAD (Thiruvananthapuram)", "Thiruvananthapuram")).toBe(true);
    expect(matchesLocationFilter("Peyad, Thiruvananthapuram", "Trivandrum")).toBe(true);
    expect(matchesLocationFilter("Koothattukulam", "Koothattukulam")).toBe(true);
    expect(matchesLocationFilter("Koothattukulam", "Thiruvananthapuram")).toBe(false);
  });

  it("8. Directory filters all four Thiruvananthapuram workers and preserves Peyad display", () => {
    const tvmWorkers: Worker[] = [
      {
        ...mockWorkersData[0],
        id: "ae4f0bd9-59a1-458e-baef-fd9374101186",
        name: "Praveen Ashokan",
        profession: "Master plumber",
        category: "plumber",
        location: "Thiruvananthapuram",
        status: "approved",
        verified: false,
      },
      {
        ...mockWorkersData[0],
        id: "ac47b7d7-317e-446e-bb6f-d9e3e409c7cd",
        name: "Shalu",
        profession: "Plumber",
        category: "plumber",
        location: "Thiruvananthapuram",
        status: "approved",
        verified: false,
      },
      {
        ...mockWorkersData[0],
        id: "dc756639-8f96-417d-959f-4882e876bdd6",
        name: "HUSSAIN A M",
        profession: "ELECTRICAL",
        category: "electrician",
        location: "Peyad, Thiruvananthapuram",
        status: "approved",
        verified: false,
      },
      {
        ...mockWorkersData[0],
        id: "550f5bef-fd6f-4101-8ca2-4f86cf967221",
        name: "Ajith P",
        profession: "PLUMBER",
        category: "plumber",
        location: "Thiruvananthapuram",
        status: "approved",
        verified: false,
      },
      {
        ...mockWorkersData[0],
        id: "w25",
        name: "Vishnu Sajeevan",
        location: "Koothattukulam",
        status: "approved",
      },
    ];

    render(
      <WorkersDirectoryClient
        initialWorkers={tvmWorkers}
        initialSearch="Thiruvananthapuram"
      />
    );

    expect(screen.getByText("Praveen Ashokan")).toBeInTheDocument();
    expect(screen.getByText("Shalu")).toBeInTheDocument();
    expect(screen.getByText("HUSSAIN A M")).toBeInTheDocument();
    expect(screen.getByText("Ajith P")).toBeInTheDocument();
    expect(screen.getByText("Peyad, Thiruvananthapuram · Nearby areas")).toBeInTheDocument();
    expect(screen.queryByText("Vishnu Sajeevan")).not.toBeInTheDocument();
  });
});
