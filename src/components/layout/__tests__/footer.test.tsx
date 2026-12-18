import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

let mockLanguage: "en" | "ml" = "en";

vi.mock("@/context/language-context", () => ({
  useLanguage: () => ({
    language: mockLanguage,
    setLanguage: vi.fn(),
    t: (key: string) => key,
  }),
}));

import { Footer } from "@/components/layout/footer";
import { SUPPORT_EMAIL } from "@/lib/constants";

describe("Footer contact email", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLanguage = "en";
  });

  it("renders a subtle clickable mailto link for SUPPORT_EMAIL", () => {
    render(<Footer />);
    const link = screen.getByRole("link", { name: SUPPORT_EMAIL });
    expect(link).toHaveAttribute("href", `mailto:${SUPPORT_EMAIL}`);
  });

  it("copies SUPPORT_EMAIL and shows temporary confirmation when copy is clicked", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<Footer />);
    const copyBtn = screen.getByRole("button", { name: "Copy contact email" });
    await user.click(copyBtn);

    expect(writeText).toHaveBeenCalledWith(SUPPORT_EMAIL);
    expect(screen.getByText("Copied")).toBeInTheDocument();
  });

  it("handles rejected clipboard writes without throwing", async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error("Clipboard denied"));
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<Footer />);
    const copyBtn = screen.getByRole("button", { name: "Copy contact email" });
    await user.click(copyBtn);

    expect(writeText).toHaveBeenCalledWith(SUPPORT_EMAIL);
    expect(screen.queryByText("Copied")).not.toBeInTheDocument();
  });

  it("removes Popular Services and opens ContactDialog to submit a message", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<Footer />);

    expect(screen.queryByText("Popular Services")).not.toBeInTheDocument();
    expect(screen.getByText("Contact Us")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Send a Message" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Your Email or Phone"), "9876543210");
    await user.type(screen.getByLabelText("Message"), "Hello from Koothattukulam.");
    await user.click(screen.getByRole("button", { name: "Send Message" }));

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contact",
      expect.objectContaining({
        method: "POST",
      })
    );
    expect(await screen.findByText("Message received!")).toBeInTheDocument();

    vi.unstubAllGlobals();
  });
});
