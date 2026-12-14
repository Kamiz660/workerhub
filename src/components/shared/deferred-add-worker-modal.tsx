"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { EVENTS } from "@/lib/constants";

const LazyAddWorkerModal = dynamic(
  () =>
    import("@/components/shared/add-worker-modal").then(
      (mod) => mod.AddWorkerModal
    ),
  { ssr: false }
);

/**
 * Defers downloading and hydrating AddWorkerModal until the first
 * OPEN_ADD_WORKER_MODAL event fires.
 */
export function DeferredAddWorkerModal() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted) return;
    const handleFirstOpen = () => setMounted(true);
    window.addEventListener(EVENTS.OPEN_ADD_WORKER_MODAL, handleFirstOpen, {
      once: true,
    });
    return () => {
      window.removeEventListener(EVENTS.OPEN_ADD_WORKER_MODAL, handleFirstOpen);
    };
  }, [mounted]);

  if (!mounted) return null;
  return <LazyAddWorkerModal initialOpen />;
}
