"use client";

import { useState, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { ArrowRight, CheckCircle2, Loader2, MapPin, X } from "lucide-react";
import { useLanguage } from "@/context/language-context";
import { EVENTS } from "@/lib/constants";
import { matchNearbyLocations } from "@/data/nearby-locations";

const AREA_REQUEST_STORAGE_KEY = "workerhub_area_request";
const CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

interface AreaRequestFormProps {
  variant?: "dropdown" | "card";
  onClose?: () => void;
  initialLocation?: string | null;
  noticeMessage?: string | null;
}

function getStoredAreaSubmission(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AREA_REQUEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { location?: string };
    return typeof parsed?.location === "string" && parsed.location.trim()
      ? parsed.location
      : null;
  } catch {
    return null;
  }
}

function subscribeAreaStorage(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  return () => window.removeEventListener("storage", onStoreChange);
}

export function AreaRequestForm({
  variant = "card",
  onClose,
  initialLocation = null,
  noticeMessage = null,
}: AreaRequestFormProps) {
  const { t, language } = useLanguage();
  const [locationInput, setLocationInput] = useState(initialLocation || "");
  const [prevInitialLocation, setPrevInitialLocation] = useState(initialLocation);
  const [hpWebsite, setHpWebsite] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const storedSubmittedArea = useSyncExternalStore(
    subscribeAreaStorage,
    getStoredAreaSubmission,
    () => null
  );
  const [localSubmittedArea, setLocalSubmittedArea] = useState<string | null>(null);
  const submittedArea = localSubmittedArea ?? storedSubmittedArea;
  const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (initialLocation !== prevInitialLocation) {
    setPrevInitialLocation(initialLocation);
    if (initialLocation?.trim()) {
      setLocationInput(initialLocation.trim());
      setErrorMsg(null);
    }
  }

  useEffect(() => {
    const handleSyncedSubmit = (event: Event) => {
      const detail = (event as CustomEvent<{ location?: string }>).detail;
      const nextLoc = detail?.location || getStoredAreaSubmission() || "requested";
      setLocalSubmittedArea(nextLoc);
      setErrorMsg(null);
    };

    window.addEventListener(EVENTS.AREA_REQUEST_SUBMITTED, handleSyncedSubmit);
    return () => {
      window.removeEventListener(EVENTS.AREA_REQUEST_SUBMITTED, handleSyncedSubmit);
      if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    };
  }, []);

  const normalizedInput = useMemo(
    () => locationInput.normalize("NFC").trim().replace(/\s+/g, " "),
    [locationInput]
  );

  const isValid = useMemo(() => {
    const len = [...normalizedInput].length;
    return len >= 2 && len <= 100 && !CONTROL_CHARS_REGEX.test(normalizedInput);
  }, [normalizedInput]);

  const suggestions = useMemo(() => {
    if (!isFocused || !locationInput.trim()) return [];
    const matches = matchNearbyLocations(locationInput, language, 5);
    if (
      matches.length === 1 &&
      matches[0].normalize("NFC").toLowerCase() === normalizedInput.toLowerCase()
    ) {
      return [];
    }
    return matches;
  }, [isFocused, locationInput, language, normalizedInput]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (!isValid || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      const response = await fetch("/api/area-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: normalizedInput,
          sourcePage:
            typeof window !== "undefined" ? window.location.pathname : "/",
          hp_website: hpWebsite,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrorMsg(
          typeof data?.error === "string"
            ? data.error
            : t("areaRequest.errorGeneric")
        );
        return;
      }

      const savedLocation =
        typeof data?.location === "string" ? data.location : normalizedInput;

      try {
        localStorage.setItem(
          AREA_REQUEST_STORAGE_KEY,
          JSON.stringify({ location: savedLocation, timestamp: Date.now() })
        );
      } catch {
        // Ignore storage errors
      }

      setLocalSubmittedArea(savedLocation);
      window.dispatchEvent(
        new CustomEvent(EVENTS.AREA_REQUEST_SUBMITTED, {
          detail: { location: savedLocation },
        })
      );
    } catch {
      setErrorMsg(t("areaRequest.errorGeneric"));
    } finally {
      setIsSubmitting(false);
    }
  }

  const wrapperClass =
    variant === "dropdown"
      ? "bg-white p-2.5"
      : "mt-2.5 bg-white border border-slate-200/80 rounded-xl px-3.5 py-2.5 shadow-2xs";

  if (submittedArea) {
    return (
      <div
        className={wrapperClass}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div
            role="status"
            className="flex items-center gap-2 text-xs font-semibold text-emerald-700 leading-relaxed"
          >
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>{t("areaRequest.success")}</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={wrapperClass}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <p className="text-xs font-bold text-slate-800 leading-relaxed">
          {t("areaRequest.heading")}
        </p>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {noticeMessage && (
        <p className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200/70 rounded-lg px-2.5 py-1.5 mb-2 leading-relaxed">
          {noticeMessage}
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate>
        {/* Honeypot */}
        <input
          type="text"
          name="hp_website"
          value={hpWebsite}
          onChange={(e) => setHpWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />

        <div className="flex items-center bg-slate-50 focus-within:bg-white border border-primary/40 focus-within:border-primary/60 focus-within:ring-2 focus-within:ring-primary/20 rounded-xl p-1 transition-all">
          <input
            type="text"
            value={locationInput}
            onChange={(e) => {
              setLocationInput(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            onFocus={() => {
              if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
              setIsFocused(true);
            }}
            onBlur={() => {
              blurTimerRef.current = setTimeout(() => setIsFocused(false), 150);
            }}
            placeholder={t("areaRequest.placeholder")}
            aria-label={t("areaRequest.heading")}
            maxLength={100}
            className="flex-1 min-w-0 h-8 bg-transparent px-2.5 text-xs sm:text-sm font-medium text-slate-900 placeholder:text-slate-400 outline-none"
          />

          <button
            type="submit"
            disabled={!isValid || isSubmitting}
            className="h-8 px-3.5 rounded-lg bg-primary hover:bg-primary/90 disabled:bg-primary/15 disabled:text-primary/50 text-white text-xs font-bold inline-flex items-center justify-center gap-1 shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed shadow-2xs"
          >
            {isSubmitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <>
                <span>{t("areaRequest.submitBtn")}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>

        {suggestions.length > 0 && (
          <div
            className="mt-2 flex flex-wrap gap-1.5"
            role="listbox"
            aria-label="Nearby towns"
          >
            {suggestions.map((town) => (
              <button
                key={town}
                type="button"
                role="option"
                aria-selected={false}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setLocationInput(town);
                  setIsFocused(false);
                  if (errorMsg) setErrorMsg(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-primary/10 text-slate-700 hover:text-primary text-xs font-medium transition-colors cursor-pointer"
              >
                <MapPin className="h-3 w-3 shrink-0" />
                <span>{town}</span>
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <p role="alert" className="text-xs text-rose-600 font-medium mt-1.5">
            {errorMsg}
          </p>
        )}
      </form>
    </div>
  );
}
