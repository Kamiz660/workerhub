"use client";

import { useState, useEffect, useCallback, useMemo, useDeferredValue, useRef } from "react";
import {
  searchWorkers,
  getImmediateSearchWorkers,
  invalidateWorkerCache,
  filterWorkers,
  getSessionShuffleSeed,
  orderWorkersForDisplay,
} from "@/services/workers";
import { useGeolocation } from "@/hooks/use-geolocation";
import { EVENTS, ACTIVE_TOWNS, matchActiveTown } from "@/lib/constants";
import { trackMetaConversion } from "@/lib/meta-tracker";
import { useLanguage } from "@/context/language-context";
import { getPendingSubmissions } from "@/lib/pending-submissions";
import type { Worker } from "@/lib/types";
import { X } from "lucide-react";

import { MobileHeroSearch, DesktopHeroSearch } from "@/features/search/components/hero-search";
import { MobileCtaBanner, DesktopCtaBanner } from "@/features/home/components/cta-banner";
import { HowToUseMobile, HowToUseDesktop } from "@/features/home/components/how-to-use";
import { MobileCategoryGrid, DesktopCategoryRow } from "@/features/home/components/category-grid";
import { WorkerResults, type LocationBadge } from "@/features/home/components/worker-results";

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
  const deferredLocationQuery = useDeferredValue(locationQuery);
  const deferredJobQuery = useDeferredValue(jobQuery);
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [showJobDropdown, setShowJobDropdown] = useState(false);
  const [offline, setOffline] = useState(false);

  // ─── Workers State ───
  const [remoteResult, setRemoteResult] = useState<{
    key: string;
    workers: Worker[];
  } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const queryKey = `${deferredLocationQuery}::${deferredJobQuery}`;
  const isDefaultQuery =
    deferredLocationQuery === "Koothattukulam" && deferredJobQuery === "";

  const immediate = useMemo(
    () => getImmediateSearchWorkers(deferredLocationQuery, deferredJobQuery),
    [deferredLocationQuery, deferredJobQuery]
  );

  const baseWorkers = useMemo(() => {
    if (initialDataComplete) {
      return filterWorkers(initialWorkers, deferredLocationQuery, deferredJobQuery);
    }
    if (isDefaultQuery && initialWorkers.length >= immediate.workers.length) {
      return filterWorkers(initialWorkers, "Koothattukulam", "");
    }
    return immediate.workers;
  }, [
    initialDataComplete,
    initialWorkers,
    deferredLocationQuery,
    deferredJobQuery,
    isDefaultQuery,
    immediate.workers,
  ]);

  const serverWorkers =
    remoteResult?.key === queryKey ? remoteResult.workers : baseWorkers;
  const [pendingWorkers, setPendingWorkers] = useState<Worker[]>([]);
  const [sessionSeed, setSessionSeed] = useState<string | null>(null);

  useEffect(() => {
    setSessionSeed(getSessionShuffleSeed());
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const approvedIds = new Set(serverWorkers.map((w) => w.id));
      setPendingWorkers(getPendingSubmissions(approvedIds));
    });
    return () => {
      active = false;
    };
  }, [serverWorkers]);

  const workers = useMemo(() => {
    const approvedIds = new Set(serverWorkers.map((w) => w.id));
    const loc = deferredLocationQuery.trim().toLowerCase();
    const job = deferredJobQuery.trim().toLowerCase();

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

    const orderedServer = orderWorkersForDisplay(serverWorkers, sessionSeed);
    return [...visiblePending, ...orderedServer];
  }, [serverWorkers, pendingWorkers, deferredLocationQuery, deferredJobQuery, sessionSeed]);

  const locationBadges = useMemo<LocationBadge[]>(() => {
    const byId = new Map<string, Worker>();
    for (const w of initialWorkers) {
      byId.set(w.id, w);
    }
    for (const w of pendingWorkers) {
      if (!byId.has(w.id)) byId.set(w.id, w);
    }

    const activePool = Array.from(byId.values()).filter((w) => {
      const name = w.name?.toLowerCase().trim() || "";
      return (
        !name.includes("testuser") &&
        !name.includes("test user") &&
        name !== "test" &&
        !name.startsWith("test")
      );
    });

    const badges: LocationBadge[] = [];
    for (const town of ACTIVE_TOWNS) {
      const count = activePool.filter((w) => {
        const locLower = w.location.toLowerCase();
        return (
          locLower.includes(town.value.toLowerCase()) ||
          town.aliases.some((alias) => locLower.includes(alias))
        );
      }).length;
      if (count > 0) {
        badges.push({ id: town.id, value: town.value, count });
      }
    }

    const extraTowns = new Map<string, { value: string; count: number }>();
    for (const w of activePool) {
      const locLower = w.location.toLowerCase();
      const matchesActiveTown = ACTIVE_TOWNS.some(
        (town) =>
          locLower.includes(town.value.toLowerCase()) ||
          town.aliases.some((alias) => locLower.includes(alias))
      );
      if (matchesActiveTown) continue;

      const trimmedLoc = w.location.trim();
      if (!trimmedLoc) continue;
      const key = trimmedLoc.toLowerCase();
      const existing = extraTowns.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        extraTowns.set(key, { value: trimmedLoc, count: 1 });
      }
    }

    for (const extra of extraTowns.values()) {
      badges.push({ value: extra.value, count: extra.count });
    }

    badges.sort((a, b) => b.count - a.count);

    return badges;
  }, [initialWorkers, pendingWorkers]);

  const isLoading = isSyncing && workers.length === 0;

  // ─── Hooks ───
  const { language } = useLanguage();
  const { isLocating, getCurrentLocation } = useGeolocation();
  const [detectedRequestArea, setDetectedRequestArea] = useState<string | null>(null);
  const [gpsLocationStatus, setGpsLocationStatus] = useState<
    "in-pilot" | "outside-pilot" | null
  >(null);
  const gpsStatusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (gpsStatusTimerRef.current) clearTimeout(gpsStatusTimerRef.current);
    };
  }, []);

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
    if (initialDataComplete || immediate.isFresh) {
      return;
    }

    let isActive = true;
    const count = baseWorkers.length;

    Promise.resolve().then(() => {
      if (!isActive) return;
      if (count === 0) setIsSyncing(true);
      syncWorkers(
        queryKey,
        deferredLocationQuery,
        deferredJobQuery,
        () => !isActive,
        count
      );
    });

    return () => {
      isActive = false;
    };
  }, [
    queryKey,
    deferredLocationQuery,
    deferredJobQuery,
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

  // ─── Handlers ───
  const scrollToResults = useCallback(() => {
    const el = document.getElementById("results-section");
    if (el) {
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 80);
      window.scrollTo({ top, behavior: "smooth" });
    }
  }, []);

  const scrollToMobileJobDropdown = useCallback(() => {
    setShowLocationDropdown(false);
    setShowJobDropdown(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    const el = document.getElementById("job-input-mobile");
    if (el) {
      el.focus({ preventScroll: true });
    }
  }, []);

  const handleGetCurrentLocation = async () => {
    const city = await getCurrentLocation();
    if (!city) return;

    const trimmed = city.trim();
    if (gpsStatusTimerRef.current) clearTimeout(gpsStatusTimerRef.current);

    const matchedTown = matchActiveTown(trimmed);
    if (matchedTown) {
      setLocationQuery(matchedTown);
      setDetectedRequestArea(null);
      setGpsLocationStatus("in-pilot");
      setShowLocationDropdown(false);
      gpsStatusTimerRef.current = setTimeout(() => {
        setGpsLocationStatus(null);
      }, 3000);
    } else {
      setDetectedRequestArea(trimmed);
      setGpsLocationStatus("outside-pilot");
      setShowJobDropdown(false);
      setShowLocationDropdown(true);
    }
  };

  const handleLocationSelect = useCallback((townValue: string) => {
    if (gpsStatusTimerRef.current) clearTimeout(gpsStatusTimerRef.current);
    setLocationQuery(townValue);
    setDetectedRequestArea(null);
    setGpsLocationStatus(null);
    setShowLocationDropdown(false);
  }, []);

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
    isLocating,
    detectedRequestArea,
    gpsLocationStatus,
    locationBadges,
    onLocationSelect: handleLocationSelect,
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
          <HowToUseMobile onChooseWorkClick={scrollToMobileJobDropdown} />
          <MobileCategoryGrid
            onCategorySelect={(label) => {
              handleCategorySelect(label);
              scrollToResults();
            }}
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
          className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none transition-[opacity,transform] duration-500 ease-out ${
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
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[9999] bg-slate-900/95 text-white text-xs px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 border border-slate-700/50 backdrop-blur-sm transition-opacity duration-300">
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
          locationQuery={deferredLocationQuery}
          jobQuery={deferredJobQuery}
          onClearFilters={handleClearFilters}
          isLoading={isLoading}
          locationBadges={locationBadges}
          onLocationSelect={handleLocationSelect}
        />
        <HowToUseDesktop />
      </div>

      {children}
    </div>
  );
}
