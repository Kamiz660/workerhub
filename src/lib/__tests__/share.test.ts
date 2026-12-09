import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getWhatsAppShareUrl, shareWorkerHub } from "@/lib/share";

describe("Share utilities", () => {
  const originalShare = navigator.share;
  const originalClipboard = navigator.clipboard;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    Object.defineProperty(navigator, "share", {
      value: originalShare,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: originalClipboard,
      configurable: true,
      writable: true,
    });
  });

  it("builds localized WhatsApp deep link without recipient phone number", () => {
    const enUrl = getWhatsAppShareUrl("en", "https://workerhub.in");
    expect(enUrl).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(enUrl)).toContain("https://workerhub.in");

    const mlUrl = getWhatsAppShareUrl("ml", "https://workerhub.in");
    expect(mlUrl).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(mlUrl)).toContain("കൂത്താട്ടുകുളത്തെ");
  });

  it("does NOT trigger clipboard fallback when user cancels native share (AbortError)", async () => {
    const abortErr = new DOMException("Share canceled", "AbortError");
    const shareMock = vi.fn().mockRejectedValue(abortErr);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "share", {
      value: shareMock,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    const outcome = await shareWorkerHub("en", "https://workerhub.in");

    expect(outcome).toBe("cancelled");
    expect(shareMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock).not.toHaveBeenCalled();
  });

  it("falls back to clipboard copy when native share is unavailable", async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);

    Object.defineProperty(navigator, "share", {
      value: undefined,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
      writable: true,
    });

    const outcome = await shareWorkerHub("en", "https://workerhub.in");

    expect(outcome).toBe("copied");
    expect(writeTextMock).toHaveBeenCalledWith("https://workerhub.in");
  });
});
