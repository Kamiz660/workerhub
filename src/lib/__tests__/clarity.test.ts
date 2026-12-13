import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  trackClarityEvent,
  __resetClarityTagStoreForTest,
} from "@/lib/clarity";

describe("trackClarityEvent", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    __resetClarityTagStoreForTest();
    delete window.clarity;
  });

  afterEach(() => {
    delete window.clarity;
  });

  it("no-ops safely when window.clarity is unavailable", () => {
    expect(() =>
      trackClarityEvent("worker_clicked", {
        workerId: "w25",
        workerName: "Vishnu Sajeevan",
        surface: "worker_card",
      })
    ).not.toThrow();
  });

  it("tracks worker_clicked with tags on worker_card", () => {
    const mockClarity = vi.fn();
    window.clarity = mockClarity;

    trackClarityEvent("worker_clicked", {
      workerId: "w25",
      workerName: "Vishnu Sajeevan",
      surface: "worker_card",
    });

    expect(mockClarity).toHaveBeenCalledWith("set", "worker_id", ["w25"]);
    expect(mockClarity).toHaveBeenCalledWith("set", "worker_name", ["Vishnu Sajeevan"]);
    expect(mockClarity).toHaveBeenCalledWith("set", "surface", ["worker_card"]);
    expect(mockClarity).toHaveBeenCalledWith("set", "worker_clicked_targets", [
      "w25:Vishnu Sajeevan:worker_card",
    ]);
    expect(mockClarity).toHaveBeenCalledWith("event", "worker_clicked");
    expect(mockClarity).not.toHaveBeenCalledWith("event", "worker_clicked_worker_card");
  });

  it("tracks contact_phone and contact_whatsapp separately with surface-scoped events", () => {
    const mockClarity = vi.fn();
    window.clarity = mockClarity;

    trackClarityEvent("contact_phone", {
      workerId: "w25",
      workerName: "Vishnu Sajeevan",
      surface: "worker_card",
    });
    trackClarityEvent("contact_whatsapp", {
      workerId: "w28",
      workerName: "Ashu",
      surface: "worker_profile",
    });

    expect(mockClarity).toHaveBeenCalledWith("event", "contact_phone");
    expect(mockClarity).toHaveBeenCalledWith("event", "contact_phone_worker_card");
    expect(mockClarity).toHaveBeenCalledWith("event", "contact_whatsapp");
    expect(mockClarity).toHaveBeenCalledWith("event", "contact_whatsapp_worker_profile");
  });

  it("accumulates array tags across multiple worker clicks without overwriting earlier attribution", () => {
    const mockClarity = vi.fn();
    window.clarity = mockClarity;

    trackClarityEvent("worker_clicked", {
      workerId: "w25",
      workerName: "Vishnu Sajeevan",
      surface: "worker_card",
    });
    trackClarityEvent("contact_phone", {
      workerId: "w29",
      workerName: "Aneesh Paulose",
      surface: "worker_profile",
    });
    trackClarityEvent("contact_whatsapp", {
      workerId: "w28",
      workerName: "Ashu",
      surface: "worker_card",
    });

    expect(mockClarity).toHaveBeenLastCalledWith("event", "contact_whatsapp_worker_card");
    expect(mockClarity).toHaveBeenCalledWith("set", "worker_id", ["w25", "w29", "w28"]);
    expect(mockClarity).toHaveBeenCalledWith("set", "worker_name", [
      "Vishnu Sajeevan",
      "Aneesh Paulose",
      "Ashu",
    ]);
    expect(mockClarity).toHaveBeenCalledWith("set", "surface", [
      "worker_card",
      "worker_profile",
    ]);
    expect(mockClarity).toHaveBeenCalledWith("set", "contact_phone_targets", [
      "w29:Aneesh Paulose:worker_profile",
    ]);
    expect(mockClarity).toHaveBeenCalledWith("set", "contact_whatsapp_targets", [
      "w28:Ashu:worker_card",
    ]);
  });

  it("strips phone numbers and email addresses before calling Clarity", () => {
    const mockClarity = vi.fn();
    window.clarity = mockClarity;

    trackClarityEvent("contact_phone", {
      workerId: "+91 95269 48845",
      workerName: "user@example.com",
      surface: "worker_card",
    });

    expect(mockClarity).toHaveBeenCalledWith("set", "worker_id", ["unknown"]);
    expect(mockClarity).toHaveBeenCalledWith("set", "worker_name", ["Worker"]);
    expect(mockClarity).toHaveBeenCalledWith("set", "contact_phone_targets", [
      "unknown:Worker:worker_card",
    ]);
  });
});
