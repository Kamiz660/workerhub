import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { workers as seedWorkers } from "@/data/workers";

const mockSearchWorkers = vi.fn().mockResolvedValue(seedWorkers);

vi.mock("@/services/workers", () => ({
  searchWorkers: (...args: unknown[]) => mockSearchWorkers(...args),
  getImmediateSearchWorkers: vi.fn(() => ({
    workers: seedWorkers,
    isFresh: true,
  })),
  invalidateWorkerCache: vi.fn(),
}));

vi.mock("@/hooks/use-geolocation", () => ({
  useGeolocation: () => ({
    isLocating: false,
    getCurrentLocation: vi.fn().mockResolvedValue(null),
  }),
}));

vi.mock("@/lib/meta-tracker", () => ({
  trackMetaConversion: vi.fn(),
}));

vi.mock("@/lib/pending-submissions", () => ({
  getPendingSubmissions: vi.fn(() => []),
}));

vi.mock("@/context/language-context", () => ({
  useLanguage: () => ({
    language: "en",
    setLanguage: vi.fn(),
    t: (key: string) => {
      const translations: Record<string, string> = {
        "categories.electrician": "Electrician",
        "categories.plumber": "Plumber",
        "categories.carpenter": "Carpenter",
        "categories.painter": "Painter",
        "categories.mechanic": "Mechanic",
        "categories.cleaner": "Cleaner",
        "categories.mason": "Mason",
        "howItWorks.title": "How to Use",
        "howItWorks.step1Mobile": "Pick Town",
        "howItWorks.step2Mobile": "Choose Work",
        "howItWorks.step3Mobile": "Direct Call",
        "howItWorks.step4Mobile": "Hire Free",
        "hero.pilotLocation": "Koothattukulam",
        "hero.livePilot": "Live Pilot",
        "hero.locationLabel": "Location",
        "hero.jobLabel": "Service",
        "hero.selectService": "Select Service",
        "hero.currentLocation": "Current Location",
        "results.title": "Available Workers",
        "results.countSingular": "Worker",
        "results.countPlural": "Workers",
        "results.clearFilters": "Clear Filters",
        "results.tailCardTitle": "List Your Service",
        "common.alwaysFree": "Always Free",
        "common.loading": "Loading...",
      };
      return translations[key] || key;
    },
  }),
}));

import { HomeClient } from "@/features/home/components/home-client";

describe("HomeClient mobile scroll behaviors", () => {
  let scrollToSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    scrollToSpy = vi.fn();
    Object.defineProperty(window, "scrollTo", {
      value: scrollToSpy,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  it("scrolls to results-section when clicking Electrician or Plumber badge on mobile, leaving desktop unchanged", async () => {
    const user = userEvent.setup();
    render(<HomeClient initialWorkers={seedWorkers} initialDataComplete />);

    const resultsEl = document.getElementById("results-section");
    expect(resultsEl).toBeTruthy();
    vi.spyOn(resultsEl!, "getBoundingClientRect").mockReturnValue({
      top: 720,
      left: 0,
      right: 390,
      bottom: 1200,
      width: 390,
      height: 480,
      x: 0,
      y: 720,
      toJSON: () => ({}),
    });

    const plumberButtons = screen.getAllByRole("button", { name: "Plumber" });
    expect(plumberButtons.length).toBeGreaterThanOrEqual(2);

    // First button is MobileCategoryGrid; second is DesktopCategoryRow
    await user.click(plumberButtons[0]);
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 640,
      behavior: "smooth",
    });

    scrollToSpy.mockClear();

    const electricianButtons = screen.getAllByRole("button", { name: "Electrician" });
    await user.click(electricianButtons[0]);
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 640,
      behavior: "smooth",
    });

    // Desktop row click should NOT call mobile scrollTo
    scrollToSpy.mockClear();
    await user.click(plumberButtons[1]);
    expect(scrollToSpy).not.toHaveBeenCalled();
  });

  it("smooth-scrolls to the top and opens #mobile-job-dropdown-list when clicking Choose Work in HowToUseMobile", async () => {
    const user = userEvent.setup();
    render(<HomeClient initialWorkers={seedWorkers} initialDataComplete />);

    const jobInputMobile = document.getElementById("job-input-mobile");
    expect(jobInputMobile).toBeTruthy();

    // Ensure dropdown starts closed
    expect(document.getElementById("mobile-job-dropdown-list")).toBeNull();

    const chooseWorkBtn = screen.getByRole("button", { name: "Choose Work" });
    await user.click(chooseWorkBtn);

    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    expect(scrollToSpy).toHaveBeenCalledWith({
      top: 0,
      behavior: "smooth",
    });

    const dropdown = document.getElementById("mobile-job-dropdown-list");
    expect(dropdown).toBeTruthy();
    expect(within(dropdown!).getByRole("option", { name: /Electrician/i })).toBeInTheDocument();
  });
});
