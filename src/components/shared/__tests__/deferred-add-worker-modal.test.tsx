import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { render, screen, act, waitFor } from "@testing-library/react";
import { EVENTS } from "@/lib/constants";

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

import { DeferredAddWorkerModal } from "../deferred-add-worker-modal";

describe("DeferredAddWorkerModal", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it(
    "does not mount the modal until OPEN_ADD_WORKER_MODAL fires, then opens on the first dispatch",
    async () => {
      render(<DeferredAddWorkerModal />);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

      await act(async () => {
        window.dispatchEvent(new CustomEvent(EVENTS.OPEN_ADD_WORKER_MODAL));
      });

      await waitFor(
        () => {
          expect(screen.getByRole("dialog")).toBeInTheDocument();
        },
        { timeout: 10000 }
      );
    },
    15000
  );
});
