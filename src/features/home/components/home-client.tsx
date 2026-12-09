"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  searchWorkers,
  getImmediateSearchWorkers,
  invalidateWorkerCache,
} from "@/services/workers";
import { useGeolocation } from "@/hooks/use-geolocation";
import { EVENTS } from "@/lib/constants";
import { trackMetaConversion } from "@/lib/meta-tracker";
import { useLanguage } from "@/context/language-context";
import { getPendingSubmissions } from "@/lib/pending-submissions";
import type { Worker } from "@/lib/types";
import { X } from "lucide-react";

import { MobileHeroSearch, DesktopHeroSearch } from "@/features/search/components/hero-search";
import { MobileCtaBanner, DesktopCtaBanner } from "@/features/home/components/cta-banner";
import { HowToUseMobile, HowToUseDesktop } from "@/features/home/components/how-to-use";
import { MobileCategoryGrid, DesktopCategoryRow } from "@/features/home/components/category-grid";
import { WorkerResults } from "@/features/home/components/worker-results";

interface HomeClientProps {
  initialWorkers: Worker[];
  initialDataComplete?: boolean;
  children?: React.ReactNode;
}

export function HomeClient({
  initialWorkers,
  initialDataComplete = false,
  children,
}: HomeClientProps) {
  // ─── Search State ───
  const [locationQuery, setLocationQuery] = useState("Koothattukulam");
  const [jobQuery, setJobQuery] = useState("");
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [showJobDropdown, setShowJobDropdown] = useState(false);
  const [offline, setOffline] = useState(false);

  // ─── Workers State ───
  const [remoteResult, setRemoteResult] = useState<{
    key: string;
    workers: Worker[];
  } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const queryKey = `${locationQuery}::${jobQuery}`;
  const isDefaultQuery = locationQuery === "Koothattukulam" && jobQuery === "";

  const immediate = useMemo(
    () => getImmediateSearchWorkers(locationQuery, jobQuery),
    [locationQuery, jobQuery]
  );

  const baseWorkers = useMemo(() => {
    if (isDefaultQuery && initialWorkers.length >= immediate.workers.length) {
      return initialWorkers;
    }
    return immediate.workers;
  }, [isDefaultQuery, initialWorkers, immediate.workers]);

  const serverWorkers =
    remoteResult?.key === queryKey ? remoteResult.workers : baseWorkers;
  const [pendingWorkers, setPendingWorkers] = useState<Worker[]>([]);

  useEffect(() => {
    const approvedIds = new Set(serverWorkers.map((w) => w.id));
    setPendingWorkers(getPendingSubmissions(approvedIds));
  }, [serverWorkers]);

  const workers = useMemo(() => {
    const approvedIds = new Set(serverWorkers.map((w) => w.id));
    const loc = locationQuery.trim().toLowerCase();
    const job = jobQuery.trim().toLowerCase();

    const visiblePending = pendingWorkers.filter((w) => {
      if (approvedIds.has(w.id)) return false;
      const matchLoc = !loc || w.location.toLowerCase().includes(loc);
      const matchJob =
        !job ||
        w.name.toLowerCase().includes(job) ||
        w.profession.toLowerCase().includes(job) ||
        w.category.toLowerCase().includes(job) ||
        w.services.some((s) => s.toLowerCase().includes(job)) ||
        (w.bio ? w.bio.toLowerCase().includes(job) : false);
      return matchLoc && matchJob;
    });

    return [...visiblePending, ...serverWorkers];
  }, [serverWorkers, pendingWorkers, locationQuery, jobQuery]);

  const isLoading = isSyncing && workers.length === 0;

  // ─── Animated Placeholder State ───
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [placeholderVisible, setPlaceholderVisible] = useState(true);

  // ─── Hooks ───
  const { language } = useLanguage();
  const { isLocating, getCurrentLocation } = useGeolocation();

  // ─── Pilot Version Toast (Auto-dismisses after 2.5 seconds) ───
  const [showPilotToast, setShowPilotToast] = useState(false);
  const [pilotToastMounted, setPilotToastMounted] = useState(true);

  useEffect(() => {
    const enterTimer = setTimeout(() => setShowPilotToast(true), 200);
    const leaveTimer = setTimeout(() => setShowPilotToast(false), 2700);
    const unmountTimer = setTimeout(() => setPilotToastMounted(false), 3200);
    return () => {
      clearTimeout(enterTimer);
      clearTimeout(leaveTimer);
      clearTimeout(unmountTimer);
    };
  }, []);

  // ─── Sync workers with Supabase (non-blocking when immediate results exist) ───
  const syncWorkers = useCallback(
    async (
      targetKey: string,
      targetLocation: string,
      targetJob: string,
      isCancelled?: () => boolean,
      immediateCount = 0
    ) => {
      try {
        const results = await searchWorkers(targetLocation, targetJob);
        if (!isCancelled?.()) {
          setRemoteResult({ key: targetKey, workers: results });
        }
      } catch (err) {
        console.error("Failed to fetch workers:", err);
        setOffline(true);
        setTimeout(() => setOffline(false), 4000);
        if (!isCancelled?.() && immediateCount === 0) {
          setRemoteResult({ key: targetKey, workers: [] });
        }
      } finally {
        if (!isCancelled?.()) setIsSyncing(false);
      }
    },
    []
  );

  useEffect(() => {
    if ((isDefaultQuery && initialDataComplete) || immediate.isFresh) {
      return;
    }

    let isActive = true;
    const count = baseWorkers.length;

    Promise.resolve().then(() => {
      if (!isActive) return;
      if (count === 0) setIsSyncing(true);
      syncWorkers(queryKey, locationQuery, jobQuery, () => !isActive, count);
    });

    return () => {
      isActive = false;
    };
  }, [
    queryKey,
    locationQuery,
    jobQuery,
    isDefaultQuery,
    initialDataComplete,
    immediate.isFresh,
    baseWorkers.length,
    syncWorkers,
  ]);

  // ─── Listen for WORKER_ADDED to invalidate cache and re-sync ───
  useEffect(() => {
    const handler = () => {
      invalidateWorkerCache();
      setPendingWorkers(getPendingSubmissions(new Set(serverWorkers.map((w) => w.id))));
      const freshImmediate = getImmediateSearchWorkers(locationQuery, jobQuery);
      if (freshImmediate.workers.length === 0) setIsSyncing(true);
      syncWorkers(
        queryKey,
        locationQuery,
        jobQuery,
        undefined,
        freshImmediate.workers.length
      );
    };
    window.addEventListener(EVENTS.WORKER_ADDED, handler);
    return () => window.removeEventListener(EVENTS.WORKER_ADDED, handler);
  }, [queryKey, locationQuery, jobQuery, syncWorkers]);

  // ─── Listen for RESET_HOME when clicking the WorkerHub logo ───
  useEffect(() => {
    const handleResetHome = () => {
      setLocationQuery("Koothattukulam");
      setJobQuery("");
      setShowLocationDropdown(false);
      setShowJobDropdown(false);
    };
    window.addEventListener(EVENTS.RESET_HOME, handleResetHome);
    return () => window.removeEventListener(EVENTS.RESET_HOME, handleResetHome);
  }, []);

  // ─── Placeholder rotation effect ───
  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderVisible(false);
      setTimeout(() => {
        setPlaceholderIndex((prev) => (prev + 1) % 5);
        setPlaceholderVisible(true);
      }, 800);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  // ─── Handlers ───
  const scrollToResults = useCallback(() => {
    const el = document.getElementById("results-section");
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top, behavior: "smooth" });
    }
  }, []);

  const handleGetCurrentLocation = async () => {
    const city = await getCurrentLocation();
    if (city) {
      setLocationQuery(city);
      setShowLocationDropdown(false);
    }
  };

  const handleCategorySelect = (label: string) => {
    setJobQuery(label);
    if (label.trim()) {
      trackMetaConversion("Search", { search_string: label.trim() });
    }
  };

  const handleClearFilters = () => {
    setJobQuery("");
    setLocationQuery("Koothattukulam");
  };

  const searchProps = {
    locationQuery,
    setLocationQuery,
    jobQuery,
    setJobQuery,
    showLocationDropdown,
    setShowLocationDropdown,
    showJobDropdown,
    setShowJobDropdown,
    placeholderIndex,
    placeholderVisible,
    isLocating,
    onGetCurrentLocation: handleGetCurrentLocation,
    onScrollToResults: scrollToResults,
  };

  return (
    <div className="bg-[#f5f8fc] min-h-screen">
      {/* ── MOBILE ONLY ── */}
      <div className="sm:hidden">
        <MobileHeroSearch {...searchProps} />
        <div className="px-4">
          <MobileCtaBanner />
          <HowToUseMobile />
          <MobileCategoryGrid
            onCategorySelect={handleCategorySelect}
            onMoreClick={() => {
              setShowJobDropdown(true);
              document.getElementById("job-input-mobile")?.focus();
            }}
            hasLocation={!!locationQuery.trim()}
            onLocationRequired={() => setShowLocationDropdown(true)}
          />
        </div>
      </div>

      {/* Sleek Pilot Version Notification Pill (auto-fades after 2.5s) */}
      {pilotToastMounted && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-all duration-500 ease-out ${
            showPilotToast
              ? "opacity-100 translate-y-0 scale-100"
              : "opacity-0 translate-y-3 scale-95"
          }`}
        >
          <div className="bg-slate-900/80 text-white text-[12px] px-4 py-2 rounded-full shadow-lg border border-slate-700/50 backdrop-blur-md flex items-center gap-2 whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse" />
            <span className="font-bold tracking-wide text-white">
              {language === "en" ? "Live Pilot" : "ലൈവ് പൈലറ്റ്"}
            </span>
            <span className="text-slate-500">•</span>
            <span className="font-normal text-slate-300">
              {language === "en"
                ? "Koothattukulam's New Local Directory"
                : "കൂത്താട്ടുകുളത്തിന്റെ പുതിയ ലോക്കൽ ഡയറക്ടറി"}
            </span>
          </div>
        </div>
      )}

      {/* Offline toast */}
      {offline && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9999] bg-slate-900/95 text-white text-xs px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 border border-slate-700/50 backdrop-blur-sm transition-all duration-300">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
          <span>Offline mode active</span>
          <button
            onClick={() => setOffline(false)}
            className="ml-1 text-slate-400 hover:text-white cursor-pointer transition-colors p-0.5"
            aria-label="Close offline indicator"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* ── DESKTOP/TABLET ONLY ── */}
      <div className="hidden sm:block">
        <DesktopHeroSearch {...searchProps} />
        <DesktopCategoryRow
          onCategorySelect={handleCategorySelect}
          onMoreClick={() => {
            setShowJobDropdown(true);
            document.getElementById("job-input")?.focus();
          }}
          hasLocation={!!locationQuery.trim()}
          onLocationRequired={() => {
            const locInput = document.getElementById("location-input");
            if (locInput) {
              locInput.focus();
              locInput.classList.add("ring-2", "ring-red-500", "border-red-500");
              setTimeout(() => {
                locInput.classList.remove("ring-2", "ring-red-500", "border-red-500");
              }, 1500);
            }
          }}
        />
        <DesktopCtaBanner />
      </div>

      {/* ── SHARED SECTIONS ── */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <WorkerResults
          workers={workers}
          locationQuery={locationQuery}
          jobQuery={jobQuery}
          onClearFilters={handleClearFilters}
          isLoading={isLoading}
        />
        <HowToUseDesktop />
      </div>

      {children}
    </div>
  );
}
