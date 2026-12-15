import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

vi.mock("@/context/language-context", () => ({
  useLanguage: () => ({
    language: "en",
    setLanguage: vi.fn(),
    t: (key: string) => {
      const map: Record<string, string> = {
        "areaRequest.heading": "Want WorkerHub in your area?",
        "areaRequest.placeholder": "Your area or location (e.g. Piravom)",
        "areaRequest.submitBtn": "Send",
        "areaRequest.success": "Thanks! We'll keep your area in mind.",
        "areaRequest.errorGeneric": "Could not save your request. Please try again.",
      };
      return map[key] || key;
    },
  }),
}));

import { AreaRequestForm } from "../area-request-form";

describe("AreaRequestForm", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it("disables submit for empty or 1-char input and enables for >= 2 chars", () => {
    render(<AreaRequestForm variant="card" />);
    const input = screen.getByPlaceholderText("Your area or location (e.g. Piravom)");
    const button = screen.getByRole("button", { name: /Send/i });

    expect(button).toBeDisabled();

    fireEvent.change(input, { target: { value: "P" } });
    expect(button).toBeDisabled();

    fireEvent.change(input, { target: { value: "പി" } });
    expect(button).not.toBeDisabled();
  });

  it("shows 40km autofill suggestions when typing and fills input on tap", () => {
    render(<AreaRequestForm variant="dropdown" />);
    const input = screen.getByPlaceholderText("Your area or location (e.g. Piravom)");

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "Pi" } });

    const suggestion = screen.getByRole("option", { name: "Piravom" });
    expect(suggestion).toBeInTheDocument();

    fireEvent.pointerDown(suggestion);
    expect((input as HTMLInputElement).value).toBe("Piravom");
  });

  it("syncs confirmation state immediately across dropdown and card instances", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, location: "Piravom" }),
    }) as unknown as typeof fetch;

    render(
      <div>
        <AreaRequestForm variant="dropdown" />
        <AreaRequestForm variant="card" />
      </div>
    );

    const inputs = screen.getAllByPlaceholderText("Your area or location (e.g. Piravom)");
    const buttons = screen.getAllByRole("button", { name: /Send/i });

    fireEvent.change(inputs[0], { target: { value: "Piravom" } });
    fireEvent.click(buttons[0]);

    await waitFor(() => {
      const confirmations = screen.getAllByText(
        "Thanks! We'll keep your area in mind."
      );
      expect(confirmations).toHaveLength(2);
    });
  });

  it("preserves entered location and shows inline error on failure", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: "Too many requests. Please try again later." }),
    }) as unknown as typeof fetch;

    render(<AreaRequestForm variant="card" />);
    const input = screen.getByPlaceholderText(
      "Your area or location (e.g. Piravom)"
    ) as HTMLInputElement;
    const button = screen.getByRole("button", { name: /Send/i });

    fireEvent.change(input, { target: { value: "Pala" } });
    fireEvent.click(button);

    await waitFor(() => {
      expect(
        screen.getByText("Too many requests. Please try again later.")
      ).toBeInTheDocument();
    });
    expect(input.value).toBe("Pala");
  });

  it("calls onClose when the close button is clicked", () => {
    const handleClose = vi.fn();
    render(<AreaRequestForm variant="dropdown" onClose={handleClose} />);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("prefills initialLocation and displays noticeMessage when provided", () => {
    render(
      <AreaRequestForm
        variant="dropdown"
        initialLocation="Muvattupuzha"
        noticeMessage="Not live in this area yet. Request it below:"
      />
    );

    const input = screen.getByPlaceholderText(
      "Your area or location (e.g. Piravom)"
    ) as HTMLInputElement;
    expect(input.value).toBe("Muvattupuzha");
    expect(
      screen.getByText("Not live in this area yet. Request it below:")
    ).toBeInTheDocument();
  });
});
