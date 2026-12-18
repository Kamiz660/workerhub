import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { workers as seedWorkers } from "@/data/workers";

const mockSearchWorkers = vi.fn().mockResolvedValue(seedWorkers);
const mockGetCurrentLocation = vi.fn().mockResolvedValue(null);

vi.mock("@/services/workers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/workers")>();
  return {
    ...actual,
    searchWorkers: (...args: unknown[]) => mockSearchWorkers(...args),
    getImmediateSearchWorkers: vi.fn(() => ({
      workers: seedWorkers,
      isFresh: true,
    })),
    invalidateWorkerCache: vi.fn(),
  };
});

vi.mock("@/hooks/use-geolocation", () => ({
  useGeolocation: () => ({
    isLocating: false,
    getCurrentLocation: (...args: unknown[]) => mockGetCurrentLocation(...args),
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
        "hero.currentlyLive": "Currently live",
        "hero.moreTownsSoon": "More towns coming soon.",
        "hero.inKoothattukulamConfirmed": "You're in Koothattukulam",
        "hero.inTownConfirmedPrefix": "You're in",
        "hero.towns.koothattukulam": "Koothattukulam",
        "hero.towns.erattupetta": "Erattupetta",
        "hero.towns.pala": "Pala",
        "hero.towns.kakkanad": "Kakkanad",
        "hero.towns.kochi": "Kochi",
        "hero.locationLabel": "Location",
        "hero.jobLabel": "Service",
        "hero.selectService": "Select Service",
        "hero.currentLocation": "Current Location",
        "areaRequest.heading": "Want WorkerHub in your area?",
        "areaRequest.placeholder": "Your area or location (e.g. Piravom)",
        "areaRequest.submitBtn": "Send",
        "areaRequest.detectedNotLive": "Not live in this area yet. Request it below:",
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
import { orderWorkersForDisplay } from "@/services/workers";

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

  it(
    "scrolls to results-section when clicking Electrician or Plumber badge on mobile, leaving desktop unchanged",
    async () => {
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
      expect(plumberButtons.length).toBeGreaterThanOrEqual(3);

      // [0] is mobile quick trade chip; [1] is MobileCategoryGrid; [2] is DesktopCategoryRow
      await user.click(plumberButtons[1]);
      expect(scrollToSpy).toHaveBeenCalledTimes(1);
      expect(scrollToSpy).toHaveBeenCalledWith({
        top: 640,
        behavior: "smooth",
      });

      scrollToSpy.mockClear();

      const electricianButtons = screen.getAllByRole("button", { name: "Electrician" });
      await user.click(electricianButtons[1]);
      expect(scrollToSpy).toHaveBeenCalledTimes(1);
      expect(scrollToSpy).toHaveBeenCalledWith({
        top: 640,
        behavior: "smooth",
      });

      // Desktop row click should NOT call mobile scrollTo
      scrollToSpy.mockClear();
      await user.click(plumberButtons[2]);
      expect(scrollToSpy).not.toHaveBeenCalled();
    },
    15000
  );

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

  it("allows selecting Erattupetta, Pala, Kakkanad, and Kochi in Location dropdown and filters workers", async () => {
    const user = userEvent.setup();
    const multiTownWorkers = [
      ...seedWorkers,
      {
        ...seedWorkers[0],
        id: "sup-sufiyan",
        name: "Sufiyan",
        location: "Erattupetta, Pala",
        verified: false,
      },
      {
        ...seedWorkers[0],
        id: "sup-chacko",
        name: "Chacko",
        location: "Kakkanad",
        verified: false,
      },
      {
        ...seedWorkers[0],
        id: "sup-binu",
        name: "Binu",
        location: "Kochi, Ernakulam",
        verified: false,
      },
    ];

    render(<HomeClient initialWorkers={multiTownWorkers} initialDataComplete />);

    // Default Koothattukulam shows Ken Mathew, not Sufiyan
    expect(screen.getByText("Ken Mathew")).toBeInTheDocument();
    expect(screen.queryByText("Sufiyan")).not.toBeInTheDocument();

    const mobileLocBtn = document.getElementById("location-input-mobile")!;
    await user.click(mobileLocBtn);

    const dropdown = document.getElementById("mobile-location-dropdown-list")!;
    await user.click(within(dropdown).getByRole("option", { name: /^Pala\b/i }));

    expect(screen.getByText("Sufiyan")).toBeInTheDocument();
    expect(screen.queryByText("Ken Mathew")).not.toBeInTheDocument();

    // Selecting Erattupetta also matches Sufiyan ("Erattupetta, Pala")
    await user.click(mobileLocBtn);
    const dropdown2 = document.getElementById("mobile-location-dropdown-list")!;
    await user.click(within(dropdown2).getByRole("option", { name: /^Erattupetta\b/i }));
    expect(screen.getByText("Sufiyan")).toBeInTheDocument();

    // Selecting Kakkanad shows Chacko
    await user.click(mobileLocBtn);
    const dropdown3 = document.getElementById("mobile-location-dropdown-list")!;
    await user.click(within(dropdown3).getByRole("option", { name: /^Kakkanad\b/i }));
    expect(screen.getByText("Chacko")).toBeInTheDocument();
    expect(screen.queryByText("Sufiyan")).not.toBeInTheDocument();
  });

  it("auto-switches to Kochi when GPS detects Ernakulam, and opens Area Request for uncovered towns", async () => {
    const user = userEvent.setup();
    const multiTownWorkers = [
      ...seedWorkers,
      {
        ...seedWorkers[0],
        id: "sup-binu",
        name: "Binu",
        location: "Kochi, Ernakulam",
        verified: false,
      },
    ];

    render(<HomeClient initialWorkers={multiTownWorkers} initialDataComplete />);

    mockGetCurrentLocation.mockResolvedValueOnce("Ernakulam");
    const gpsButtons = screen.getAllByRole("button", { name: "Current Location" });
    await user.click(gpsButtons[0]);

    await waitFor(
      () => {
        expect(screen.getByText("Binu")).toBeInTheDocument();
        expect(screen.getAllByText("You're in Kochi").length).toBeGreaterThanOrEqual(1);
      },
      { timeout: 5000 }
    );

    mockGetCurrentLocation.mockResolvedValueOnce("Muvattupuzha");
    await user.click(gpsButtons[0]);

    await waitFor(
      () => {
        const dropdown = document.getElementById("mobile-location-dropdown-list")!;
        expect(dropdown).toBeTruthy();
        const areaInput = within(dropdown).getByPlaceholderText(
          "Your area or location (e.g. Piravom)"
        ) as HTMLInputElement;
        expect(areaInput.value).toBe("Muvattupuzha");
      },
      { timeout: 5000 }
    );
  });

  it("renders clickable location badges with worker counts for existing locations and filters on click", async () => {
    const user = userEvent.setup();
    const multiTownWorkers = [
      ...seedWorkers,
      {
        ...seedWorkers[0],
        id: "sup-sufiyan",
        name: "Sufiyan",
        location: "Erattupetta, Pala",
        verified: false,
      },
      {
        ...seedWorkers[0],
        id: "sup-chacko",
        name: "Chacko",
        location: "Kakkanad",
        verified: false,
      },
    ];

    render(<HomeClient initialWorkers={multiTownWorkers} initialDataComplete />);

    const badgesBar = document.getElementById("location-badges-bar")!;
    expect(badgesBar).toBeInTheDocument();

    const koothBtn = within(badgesBar).getByRole("button", { name: /Koothattukulam/i });
    const erattBtn = within(badgesBar).getByRole("button", { name: /Erattupetta/i });
    const palaBtn = within(badgesBar).getByRole("button", { name: /Pala/i });
    const kakkanadBtn = within(badgesBar).getByRole("button", { name: /Kakkanad/i });

    expect(koothBtn).toHaveAttribute("aria-pressed", "true");
    expect(koothBtn).toHaveTextContent(`(${seedWorkers.length})`);
    expect(erattBtn).toHaveTextContent("(1)");
    expect(palaBtn).toHaveTextContent("(1)");
    expect(kakkanadBtn).toHaveTextContent("(1)");
    expect(within(badgesBar).queryByRole("button", { name: /Kochi/i })).not.toBeInTheDocument();

    await user.click(kakkanadBtn);
    await waitFor(() => {
      expect(kakkanadBtn).toHaveAttribute("aria-pressed", "true");
      expect(koothBtn).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByText("Chacko")).toBeInTheDocument();
      expect(screen.queryByText(seedWorkers[0].name)).not.toBeInTheDocument();
    });
  });

  it("displays worker count indicator beside towns inside both mobile and desktop Location dropdowns", async () => {
    const user = userEvent.setup();
    render(<HomeClient initialWorkers={seedWorkers} initialDataComplete />);

    const expectedCountText = `${seedWorkers.length} Workers`;

    // Mobile Location dropdown
    const mobileLocBtn = document.getElementById("location-input-mobile")!;
    await user.pointer({ keys: "[MouseLeft]", target: mobileLocBtn });
    const mobileDropdown = document.getElementById("mobile-location-dropdown-list");
    expect(mobileDropdown).toBeInTheDocument();
    expect(within(mobileDropdown!).getByText(expectedCountText)).toBeInTheDocument();

    // Close mobile dropdown via its close button
    await user.click(within(mobileDropdown!).getByRole("button", { name: "Close" }));

    // Desktop Location dropdown
    const desktopLocBtn = document.getElementById("location-input")!;
    await user.pointer({ keys: "[MouseLeft]", target: desktopLocBtn });
    const desktopDropdown = document.getElementById("desktop-location-dropdown-list");
    expect(desktopDropdown).toBeInTheDocument();
    expect(within(desktopDropdown!).getByText(expectedCountText)).toBeInTheDocument();
  });

  it("scrolls only the location listbox and sorts dropdown and location badges by worker count descending", async () => {
    const user = userEvent.setup();
    const weightedWorkers = [
      ...seedWorkers,
      { ...seedWorkers[0], id: "t1", name: "Kochi One", location: "Kochi" },
      { ...seedWorkers[0], id: "t2", name: "Kochi Two", location: "Kochi" },
      { ...seedWorkers[0], id: "t3", name: "Kochi Three", location: "Kochi" },
      { ...seedWorkers[0], id: "t4", name: "Erattupetta One", location: "Erattupetta" },
    ];

    render(<HomeClient initialWorkers={weightedWorkers} initialDataComplete />);

    const badgesBar = document.getElementById("location-badges-bar")!;
    const badgeLabels = within(badgesBar)
      .getAllByRole("button")
      .map((btn) => btn.textContent || "");
    expect(badgeLabels[0]).toContain("Koothattukulam");
    expect(badgeLabels[1]).toContain("Kochi");
    expect(badgeLabels[2]).toContain("Erattupetta");

    const mobileLocBtn = document.getElementById("location-input-mobile")!;
    await user.pointer({ keys: "[MouseLeft]", target: mobileLocBtn });

    const mobileDropdown = document.getElementById("mobile-location-dropdown-list")!;
    expect(mobileDropdown).not.toHaveClass("overflow-y-auto");

    const listbox = within(mobileDropdown).getByRole("listbox");
    expect(listbox).toHaveClass("max-h-32", "overflow-y-auto");

    const optionTexts = within(listbox)
      .getAllByRole("option")
      .map((opt) => opt.textContent || "");
    expect(optionTexts[0]).toContain("Koothattukulam");
    expect(optionTexts[1]).toContain("Kochi");
    expect(optionTexts[2]).toContain("Erattupetta");
  });

  it("filters workers in 1 tap via mobile quick trade chips (All, Electrician, Plumber, More)", async () => {
    const user = userEvent.setup();
    const chipWorkers = [
      {
        ...seedWorkers[0],
        id: "chip-p",
        name: "Plumber Only",
        profession: "Plumber",
        category: "plumber" as const,
        services: ["Pipe Repair"],
        bio: "Plumbing specialist.",
      },
      {
        ...seedWorkers[0],
        id: "chip-e",
        name: "Electrician Only",
        profession: "Electrician",
        category: "electrician" as const,
        services: ["House Wiring"],
        bio: "Electrical specialist.",
      },
    ];
    render(<HomeClient initialWorkers={chipWorkers} initialDataComplete />);

    const chipsBar = document.getElementById("mobile-quick-trade-chips")!;
    expect(chipsBar).toBeInTheDocument();

    await user.click(within(chipsBar).getByRole("button", { name: "Plumber" }));
    await waitFor(() => {
      expect(screen.getByText("Plumber Only")).toBeInTheDocument();
      expect(screen.queryByText("Electrician Only")).not.toBeInTheDocument();
    });

    await user.click(within(chipsBar).getByRole("button", { name: "All" }));
    await waitFor(() => {
      expect(screen.getByText("Electrician Only")).toBeInTheDocument();
    });

    await user.click(within(chipsBar).getByRole("button", { name: "More" }));
    expect(document.getElementById("mobile-job-dropdown-list")).toBeInTheDocument();
  });

  it("keeps rated workers (rating > 0) at top without sorting by rating and shuffles rating === 0 deterministically by seed", () => {
    const sample = [
      { ...seedWorkers[0], id: "u1", rating: 0 },
      { ...seedWorkers[0], id: "r-low", rating: 3.5 },
      { ...seedWorkers[0], id: "u2", rating: 0 },
      { ...seedWorkers[0], id: "r-high", rating: 5.0 },
      { ...seedWorkers[0], id: "u3", rating: 0 },
      { ...seedWorkers[0], id: "u4", rating: 0 },
    ];

    const runA = orderWorkersForDisplay(sample, "2026-12-18-seedA");
    const runASame = orderWorkersForDisplay(sample, "2026-12-18-seedA");

    // Rated workers stay at top in original relative order (not sorted by rating value)
    expect(runA.slice(0, 2).map((w) => w.id)).toEqual(["r-low", "r-high"]);
    // Deterministic for the same session seed
    expect(runA.map((w) => w.id)).toEqual(runASame.map((w) => w.id));
    // All unrated workers remain present
    expect(new Set(runA.slice(2).map((w) => w.id))).toEqual(
      new Set(["u1", "u2", "u3", "u4"])
    );
  });
});
