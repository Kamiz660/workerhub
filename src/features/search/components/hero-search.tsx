"use client";

import { useRef, useEffect, useState } from "react";
import Image from "next/image";
import {
  Search,
  MapPin,
  Briefcase,
  BadgeCheck,
  UserSearch,
  Locate,
  Loader2,
  ChevronDown,
  ChevronUp,
  X,
  Check,
  CheckCircle2,
} from "lucide-react";
import { useLanguage } from "@/context/language-context";
import { ACTIVE_TOWNS } from "@/lib/constants";
import { trackMetaConversion } from "@/lib/meta-tracker";
import { AreaRequestForm } from "@/components/shared/area-request-form";
import type { LocationBadge } from "@/features/home/components/worker-results";

const categoriesList = [
  { id: "electrician", icon: "🔌" },
  { id: "plumber", icon: "🔧" },
  { id: "carpenter", icon: "🪚" },
  { id: "painter", icon: "🎨" },
  { id: "technician", icon: "🛠️" },
  { id: "cleaner", icon: "🧹" },
  { id: "mason", icon: "🧱" },
  { id: "welder", icon: "🔥" },
];

const activeCategories = ["electrician", "plumber"];

interface HeroSearchProps {
  locationQuery: string;
  setLocationQuery?: (value: string) => void;
  jobQuery: string;
  setJobQuery: (value: string) => void;
  showLocationDropdown: boolean;
  setShowLocationDropdown: (value: boolean | ((prev: boolean) => boolean)) => void;
  showJobDropdown: boolean;
  setShowJobDropdown: (value: boolean | ((prev: boolean) => boolean)) => void;
  isLocating: boolean;
  detectedRequestArea?: string | null;
  gpsLocationStatus?: "in-pilot" | "outside-pilot" | null;
  locationBadges?: LocationBadge[];
  onLocationSelect?: (townValue: string) => void;
  onGetCurrentLocation: () => void;
  onScrollToResults: () => void;
}

const jobExamplesEn = ["Plumber", "Electrician", "Carpenter", "Painter", "Mechanic"];
const jobExamplesMl = ["പ്ലംബർ", "ഇലക്ട്രീഷ്യൻ", "കാർപെന്റർ", "പെയിന്റർ", "ടെക്നീഷ്യൻ"];

function RotatingPlaceholder({
  examples,
  className,
}: {
  examples: string[];
  className: string;
}) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let fadeTimer: ReturnType<typeof setTimeout> | undefined;
    const interval = setInterval(() => {
      setVisible(false);
      fadeTimer = setTimeout(() => {
        setIndex((prev) => (prev + 1) % examples.length);
        setVisible(true);
      }, 800);
    }, 4000);
    return () => {
      clearInterval(interval);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [examples.length]);

  return (
    <span
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: `translateY(${visible ? "0px" : "-6px"})`,
      }}
    >
      {examples[index]}
    </span>
  );
}

function getTownDisplayName(
  townValue: string,
  t: (key: string) => string
): string {
  const match = ACTIVE_TOWNS.find(
    (item) => item.value.toLowerCase() === townValue.trim().toLowerCase()
  );
  if (!match) return townValue || t("hero.pilotLocation");
  const translated = t(`hero.towns.${match.id}`);
  return translated === `hero.towns.${match.id}` ? match.value : translated;
}

function LocationPilotDropdown({
  selectedLocation,
  onSelectLocation,
  onClose,
  detectedRequestArea,
  gpsLocationStatus,
  locationBadges,
}: {
  selectedLocation: string;
  onSelectLocation: (townValue: string) => void;
  onClose: () => void;
  detectedRequestArea?: string | null;
  gpsLocationStatus?: "in-pilot" | "outside-pilot" | null;
  locationBadges?: LocationBadge[];
}) {
  const { t } = useLanguage();

  const sortedTowns = ACTIVE_TOWNS.map((town, index) => {
    const matchedBadge = locationBadges?.find(
      (b) =>
        b.value.toLowerCase() === town.value.toLowerCase() ||
        b.id === town.id
    );
    const workerCount = locationBadges ? (matchedBadge?.count ?? 0) : undefined;
    return { town, index, workerCount };
  }).sort((a, b) => {
    const countDiff = (b.workerCount ?? 0) - (a.workerCount ?? 0);
    return countDiff !== 0 ? countDiff : a.index - b.index;
  });

  return (
    <>
      <div className="px-3.5 pt-3 pb-2.5 border-b border-slate-100 bg-slate-50/60">
        <div className="flex items-center justify-between gap-2 mb-2">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
            {t("hero.currentlyLive")}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-6 h-6 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="relative">
          <div
            className="flex flex-col gap-1 max-h-32 overflow-y-auto overscroll-contain pr-1 pb-2"
            role="listbox"
            aria-label={t("hero.locationLabel")}
          >
            {sortedTowns.map(({ town, workerCount }) => {
              const isSelected =
                selectedLocation.trim().toLowerCase() === town.value.toLowerCase();
              const label = getTownDisplayName(town.value, t);
              return (
                <button
                  key={town.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                aria-label={
                  typeof workerCount === "number"
                    ? `${label} (${workerCount} ${
                        workerCount === 1
                          ? t("results.countSingular")
                          : t("results.countPlural")
                      })`
                    : label
                }
                onPointerDown={(e) => {
                  if (e.pointerType === "touch") return;
                  e.preventDefault();
                  e.stopPropagation();
                  onSelectLocation(town.value);
                }}
                onClick={(e) => {
                  if (e.detail === 0 || (e.nativeEvent as PointerEvent).pointerType === "touch") {
                    onSelectLocation(town.value);
                  }
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs sm:text-sm transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-slate-700 hover:bg-white hover:text-slate-900 font-semibold"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MapPin className={`h-3.5 w-3.5 shrink-0 ${isSelected ? "text-primary" : "text-slate-400"}`} />
                  <span className="truncate">{label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {typeof workerCount === "number" && (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap ${
                        workerCount > 0
                          ? isSelected
                            ? "bg-primary/15 text-primary"
                            : "bg-slate-100 text-slate-600"
                          : "bg-slate-100/70 text-slate-400"
                      }`}
                    >
                      {workerCount}{" "}
                      {workerCount === 1
                        ? t("results.countSingular")
                        : t("results.countPlural")}
                    </span>
                  )}
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-600 flex items-center justify-center shrink-0">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </span>
              </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-gradient-to-t from-slate-50/95 to-transparent"
          />
        </div>
        <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
          {t("hero.moreTownsSoon")}
        </p>
      </div>
      <AreaRequestForm
        variant="dropdown"
        initialLocation={detectedRequestArea}
        noticeMessage={
          gpsLocationStatus === "outside-pilot" && detectedRequestArea
            ? t("areaRequest.detectedNotLive")
            : null
        }
      />
    </>
  );
}

/**
 * Mobile Hero + Search Card
 */
export function MobileHeroSearch({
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
  onLocationSelect,
  onGetCurrentLocation,
  onScrollToResults,
}: HeroSearchProps) {
  const { language, t } = useLanguage();
  const locationDropdownRef = useRef<HTMLDivElement>(null);
  const jobDropdownRef = useRef<HTMLDivElement>(null);
  const lastDropdownClosedAt = useRef(0);

  const jobExamples = language === "en" ? jobExamplesEn : jobExamplesMl;
  const activeTownLabel = getTownDisplayName(locationQuery, t);
  const handleSelectTown = (townValue: string) => {
    if (onLocationSelect) {
      onLocationSelect(townValue);
    } else {
      setLocationQuery?.(townValue);
      setShowLocationDropdown(false);
    }
  };

  // Handle outside clicks and keyboard navigation for dropdowns
  // Uses pointerdown (same event type as toggle buttons) so stopPropagation
  // from toggle buttons prevents this handler from running on the same tap.
  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
      if (typeof window !== "undefined" && window.matchMedia("(min-width: 640px)").matches) {
        return;
      }
      if (locationDropdownRef.current && !locationDropdownRef.current.contains(event.target as Node)) {
        setShowLocationDropdown(false);
      }
      if (jobDropdownRef.current && !jobDropdownRef.current.contains(event.target as Node)) {
        setShowJobDropdown(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowLocationDropdown(false);
        setShowJobDropdown(false);
      }
    }
    document.addEventListener("pointerdown", handleClickOutside, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [setShowLocationDropdown, setShowJobDropdown]);

  return (
    <div className="sm:hidden px-4 pt-2.5 pb-5 bg-gradient-to-b from-primary/10/40 to-[#f5f8fc]">
      {/* Hero Area */}
      <div className="flex justify-between items-center gap-3 pt-1 pb-2 mb-3">
        <div className="flex-1 text-left relative z-10">
          {language === "en" ? (
            <h1 className="text-[27px] font-extrabold text-slate-900 tracking-tight leading-[1.18]">
              <span className="whitespace-nowrap">Find Trusted Local</span> <br />
              <span className="whitespace-nowrap"><span className="text-primary">Workers</span> Near You</span>
            </h1>
          ) : (
            <h1 className="text-[24px] font-extrabold text-slate-900 tracking-tight leading-[1.22]">
              <span className="whitespace-nowrap">അടുത്തുള്ള <span className="text-primary">വിശ്വസ്തരായ</span></span> <br />
              <span className="whitespace-nowrap">തൊഴിലാളികളെ കണ്ടെത്തൂ</span>
            </h1>
          )}
          <p className="mt-2 text-[13px] text-gray-500 font-medium leading-relaxed">
            {t("hero.subtitle")}
          </p>
        </div>

        {/* Map Illustration */}
        <div className="w-[110px] h-[110px] relative flex-shrink-0 self-center">
          <Image
            src="/mobile_map_illustration.png"
            alt="Local service map showing skilled workers in Koothattukulam and nearby Kerala towns"
            width={246}
            height={180}
            sizes="110px"
            loading="eager"
            className="w-full h-full object-contain"
          />
        </div>
      </div>

      {/* Search Card */}
      <div className="bg-white border border-gray-100 shadow-sm rounded-2xl p-5 relative z-40 flex flex-col gap-4">
        
        {/* Location Field */}
        <div className="relative z-30">
          <label htmlFor="location-input-mobile" className="block text-[15px] font-bold text-gray-900 mb-2">
            {t("hero.locationLabel")}
          </label>
          <div className="relative w-full z-30" ref={locationDropdownRef}>
            <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-primary/80 z-10 pointer-events-none" />
            <button
              id="location-input-mobile"
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
                setShowJobDropdown(false);
                setShowLocationDropdown((prev) => !prev);
              }}
              onClick={(e) => {
                if (e.detail === 0) {
                  setShowJobDropdown(false);
                  setShowLocationDropdown((prev) => !prev);
                }
              }}
              className="w-full bg-white border border-gray-200/90 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 rounded-xl pl-11 pr-[156px] py-3.5 text-sm font-semibold text-gray-900 text-left outline-none transition-[border-color,box-shadow] shadow-sm flex items-center cursor-pointer"
              aria-label={`${t("hero.locationLabel")}: ${activeTownLabel}`}
              aria-expanded={showLocationDropdown}
              aria-haspopup="dialog"
              aria-controls="mobile-location-dropdown-list"
            >
              <span className="truncate">{activeTownLabel}</span>
              <ChevronDown
                className={`h-4.5 w-4.5 text-gray-400 pointer-events-none transition-transform duration-150 absolute right-[132px] top-1/2 -translate-y-1/2 ${
                  showLocationDropdown ? "rotate-180 text-primary" : ""
                }`}
              />
            </button>

            {/* Current Location Capsule */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
                setShowJobDropdown(false);
                setShowLocationDropdown(false);
                onGetCurrentLocation();
              }}
              disabled={isLocating}
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 text-[11px] font-bold hover:bg-emerald-100 active:scale-95 transition-[background-color,transform,opacity] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer z-30"
            >
              {isLocating ? t("hero.locating") : t("hero.currentLocation")}
            </button>

            {/* Location Suggestions Dropdown */}
            {showLocationDropdown && (
              <div
                id="mobile-location-dropdown-list"
                role="region"
                aria-label={t("areaRequest.heading")}
                onPointerDown={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
                className="absolute top-[105%] left-0 right-0 w-full bg-white border border-slate-200 rounded-xl shadow-lg z-50 mt-1 transition-opacity duration-150 ease-out motion-reduce:transition-none"
              >
                <LocationPilotDropdown
                  selectedLocation={locationQuery}
                  onSelectLocation={handleSelectTown}
                  onClose={() => setShowLocationDropdown(false)}
                  detectedRequestArea={detectedRequestArea}
                  gpsLocationStatus={gpsLocationStatus}
                  locationBadges={locationBadges}
                />
              </div>
            )}
          </div>
          {gpsLocationStatus === "in-pilot" && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700" role="status">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>
                {locationQuery.trim().toLowerCase() === "koothattukulam"
                  ? t("hero.inKoothattukulamConfirmed")
                  : `${t("hero.inTownConfirmedPrefix")} ${activeTownLabel}`}
              </span>
            </p>
          )}
        </div>

        {/* Job Field */}
        <div className="relative z-20">
          <label htmlFor="job-input-mobile" className="block text-[15px] font-bold text-gray-900 mb-2">
            {t("hero.jobLabel")}
          </label>
          <div className="relative w-full z-20" ref={jobDropdownRef}>
            <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-primary/80 pointer-events-none z-10" />

            {/* Dropdown Selector Button (Normal Mobile Dropdown) */}
            <button
              id="job-input-mobile"
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
                setShowLocationDropdown(false);
                setShowJobDropdown((prev) => !prev);
              }}
              className="w-full bg-white border border-gray-200/90 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 rounded-xl pl-11 pr-20 py-3.5 text-sm text-left transition-[border-color,box-shadow] shadow-sm flex items-center justify-between cursor-pointer"
              aria-label="Select Service"
              aria-expanded={showJobDropdown}
              aria-haspopup="listbox"
              aria-controls="mobile-job-dropdown-list"
            >
              {jobQuery ? (
                <span className="font-semibold text-gray-900 truncate">
                  {jobQuery}
                </span>
              ) : (
                <RotatingPlaceholder
                  examples={jobExamples}
                  className="font-medium text-gray-400 truncate transition-[opacity,transform] duration-700 ease-in-out"
                />
              )}
            </button>

            {/* Clear Button if service is selected */}
            {jobQuery && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setJobQuery("");
                }}
                className="absolute right-10 top-0 bottom-0 px-2 text-gray-400 hover:text-gray-600 active:text-primary transition-colors cursor-pointer flex items-center justify-center z-30"
                aria-label="Clear Service Selection"
                title="Clear"
              >
                <X className="h-4 w-4" />
              </button>
            )}

            {/* Dropdown toggle chevron */}
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                  document.activeElement.blur();
                }
                setShowLocationDropdown(false);
                setShowJobDropdown((prev) => !prev);
              }}
              className="absolute right-1 top-0 bottom-0 w-10 text-gray-400 hover:text-gray-600 active:text-primary transition-colors cursor-pointer flex items-center justify-center z-30"
              aria-label="Toggle Service List"
            >
              {showJobDropdown ? (
                <ChevronUp className="h-4.5 w-4.5 text-primary" />
              ) : (
                <ChevronDown className="h-4.5 w-4.5" />
              )}
            </button>

            {/* Job Suggestions Dropdown (Shows all options always) */}
            {showJobDropdown && (
              <div 
                id="mobile-job-dropdown-list"
                role="listbox"
                onPointerDown={(e) => e.stopPropagation()}
                className="absolute top-[105%] left-0 right-0 bg-slate-50/98 border border-primary/20 rounded-xl shadow-xl overflow-hidden max-h-56 overflow-y-auto z-50 mt-1 transition-opacity duration-150 ease-out motion-reduce:transition-none
                [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200/80 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-300"
              >
                {categoriesList.map((category) => {
                  const isAvailable = activeCategories.includes(category.id);
                  const categoryLabel = t(`categories.${category.id}`).split(" ")[0];
                  const isSelected = jobQuery.toLowerCase() === categoryLabel.toLowerCase() ||
                                     jobQuery.toLowerCase() === t(`categories.${category.id}`).toLowerCase();

                  if (isAvailable) {
                    return (
                      <button
                        key={category.id}
                        role="option"
                        aria-selected={isSelected}
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          lastDropdownClosedAt.current = Date.now();
                          setJobQuery(categoryLabel);
                          setShowJobDropdown(false);
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className={`w-full text-left px-4 py-2.5 hover:bg-primary/10 transition-colors flex items-center justify-between border-b border-gray-100 last:border-b-0 cursor-pointer ${
                          isSelected ? "bg-primary/5" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-lg flex-shrink-0">{category.icon}</span>
                          <span className={`text-sm ${isSelected ? "font-semibold text-primary" : "font-semibold text-gray-900"}`}>
                            {t(`categories.${category.id}`)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)] flex-shrink-0" title={language === "en" ? "Available" : "ലഭ്യമാണ്"} />
                        </div>
                      </button>
                    );
                  }
                  return (
                    <div
                      key={category.id}
                      role="option"
                      aria-disabled="true"
                      className="w-full text-left px-4 py-2.5 flex items-center justify-between border-b border-zinc-100 last:border-b-0 bg-zinc-50/90 select-none cursor-not-allowed grayscale"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-lg flex-shrink-0 grayscale opacity-60">{category.icon}</span>
                        <span className="font-semibold text-zinc-500 text-sm">{t(`categories.${category.id}`)}</span>
                      </div>
                      <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-zinc-200/90 text-zinc-600">
                        {language === "en" ? "Coming Soon" : "ഉടൻ വരും"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mobile One-Tap Trade Chips */}
          <div
            id="mobile-quick-trade-chips"
            className="mt-2.5 flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={t("hero.jobLabel")}
          >
            {(() => {
              const normalizedJob = jobQuery.trim().toLowerCase();
              const electricianLabel = t("categories.electrician").split(" ")[0];
              const plumberLabel = t("categories.plumber").split(" ")[0];
              const isAll = !normalizedJob;
              const isElectrician =
                normalizedJob === "electrician" ||
                normalizedJob === electricianLabel.toLowerCase();
              const isPlumber =
                normalizedJob === "plumber" ||
                normalizedJob === plumberLabel.toLowerCase();

              return (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setJobQuery("");
                      setShowJobDropdown(false);
                      setShowLocationDropdown(false);
                    }}
                    aria-pressed={isAll}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      isAll
                        ? "bg-primary text-white border-primary shadow-2xs"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {language === "en" ? "All" : "എല്ലാം"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJobQuery(electricianLabel);
                      setShowJobDropdown(false);
                      setShowLocationDropdown(false);
                    }}
                    aria-pressed={isElectrician}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      isElectrician
                        ? "bg-primary text-white border-primary shadow-2xs"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {electricianLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setJobQuery(plumberLabel);
                      setShowJobDropdown(false);
                      setShowLocationDropdown(false);
                    }}
                    aria-pressed={isPlumber}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      isPlumber
                        ? "bg-primary text-white border-primary shadow-2xs"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    {plumberLabel}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowLocationDropdown(false);
                      setShowJobDropdown((prev) => !prev);
                    }}
                    onClick={(e) => {
                      if (e.detail === 0) {
                        setShowLocationDropdown(false);
                        setShowJobDropdown((prev) => !prev);
                      }
                    }}
                    aria-expanded={showJobDropdown}
                    aria-controls="mobile-job-dropdown-list"
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      showJobDropdown
                        ? "bg-primary/10 text-primary border-primary/30"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span>{language === "en" ? "More" : "കൂടുതൽ"}</span>
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </>
              );
            })()}
          </div>
        </div>

        <button
          onClick={() => {
            if (Date.now() - lastDropdownClosedAt.current < 450) {
              return;
            }
            onScrollToResults();
            const query = jobQuery.trim() || activeTownLabel;
            if (query) {
              trackMetaConversion("Search", { search_string: query });
            }
          }}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-4 rounded-xl text-[15px] transition-[background-color,transform] shadow-[0_8px_16px_-6px_rgba(0,0,0,0.1)] active:scale-[0.98] flex items-center justify-center gap-2 border-0 cursor-pointer relative z-10"
        >
          <Search className="h-4.5 w-4.5" />
          {t("hero.searchBtn")}
        </button>
      </div>
    </div>
  );
}

/**
 * Desktop Hero + Search Section
 */
export function DesktopHeroSearch({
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
  onLocationSelect,
  onGetCurrentLocation,
  onScrollToResults,
}: HeroSearchProps) {
  const { language, t } = useLanguage();
  const locationDropdownRef = useRef<HTMLDivElement>(null);
  const jobDropdownRef = useRef<HTMLDivElement>(null);
  const lastDropdownClosedAt = useRef(0);

  const jobExamples = language === "en" ? jobExamplesEn : jobExamplesMl;
  const activeTownLabel = getTownDisplayName(locationQuery, t);
  const handleSelectTown = (townValue: string) => {
    if (onLocationSelect) {
      onLocationSelect(townValue);
    } else {
      setLocationQuery?.(townValue);
      setShowLocationDropdown(false);
    }
  };

  // Handle outside clicks and keyboard navigation for dropdowns
  // Uses pointerdown (same event type as toggle buttons) so stopPropagation
  // from toggle buttons prevents this handler from running on the same tap.
  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
      if (typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches) {
        return;
      }
      if (locationDropdownRef.current && !locationDropdownRef.current.contains(event.target as Node)) {
        setShowLocationDropdown(false);
      }
      if (jobDropdownRef.current && !jobDropdownRef.current.contains(event.target as Node)) {
        setShowJobDropdown(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowLocationDropdown(false);
        setShowJobDropdown(false);
      }
    }
    document.addEventListener("pointerdown", handleClickOutside, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [setShowLocationDropdown, setShowJobDropdown]);

  return (
    <section className="bg-gradient-to-b from-primary/10/70 to-[#fcfdff] border-b border-gray-100/60 relative z-30 pt-4 sm:pt-10 pb-10 sm:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative">

        {/* Left: Heading & Search Box */}
        <div className="lg:col-span-7 text-left relative z-20">
          {language === "en" ? (
            <p className="text-3xl sm:text-[3rem] font-extrabold text-slate-900 tracking-tighter leading-[1.1] flex flex-wrap items-center">
              Find Trusted Local <span className="text-primary mx-1 sm:mx-2">Workers</span> Near You
              <span className="inline-flex items-center justify-center ml-1 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/10 text-primary shadow-sm border border-primary/20">
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
            </p>
          ) : (
            <p className="text-3xl sm:text-[2.5rem] font-extrabold text-slate-900 tracking-tighter leading-[1.2] flex flex-wrap items-center">
              <span className="whitespace-nowrap">അടുത്തുള്ള <span className="text-primary mx-1 sm:mx-2">തൊഴിലാളികളെ</span></span> കണ്ടെത്തൂ
              <span className="inline-flex items-center justify-center ml-2 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/10 text-primary shadow-sm border border-primary/20">
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
            </p>
          )}
          <p className="hidden sm:block mt-3 text-sm sm:text-lg font-light text-gray-500 max-w-xl text-left">
            {t("hero.subtitleDesktop")}
          </p>

          {/* Search inputs row */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-4 mt-6 sm:mt-8 max-w-4xl lg:-mr-24 relative z-40">

            {/* Field 1: Location */}
            <div className="flex-1 flex flex-col items-start gap-1.5 relative z-30" ref={locationDropdownRef}>
              <label htmlFor="location-input" className="text-base font-bold text-gray-900 ml-1 mt-1 sm:mt-0">
                1. {t("hero.locationLabel")}
              </label>
              <div className="relative w-full">
                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-primary/80 pointer-events-none z-10" />
                <button
                  id="location-input"
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                      document.activeElement.blur();
                    }
                    setShowJobDropdown(false);
                    setShowLocationDropdown((prev) => !prev);
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) {
                      setShowJobDropdown(false);
                      setShowLocationDropdown((prev) => !prev);
                    }
                  }}
                  className="w-full bg-white border border-gray-200/90 hover:border-gray-300 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 rounded-xl pl-11 pr-18 py-3.5 text-sm font-semibold text-gray-900 text-left outline-none transition-[border-color,box-shadow] shadow-md flex items-center gap-2 cursor-pointer"
                  aria-label={`${t("hero.locationLabel")}: ${activeTownLabel}`}
                  aria-expanded={showLocationDropdown}
                  aria-haspopup="dialog"
                  aria-controls="desktop-location-dropdown-list"
                >
                  <span className="truncate">{activeTownLabel}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-gray-400 pointer-events-none transition-transform duration-150 absolute right-11 top-1/2 -translate-y-1/2 ${
                      showLocationDropdown ? "rotate-180 text-primary" : ""
                    }`}
                  />
                </button>

                {/* Compact Current Location GPS Icon */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                      document.activeElement.blur();
                    }
                    setShowJobDropdown(false);
                    setShowLocationDropdown(false);
                    onGetCurrentLocation();
                  }}
                  disabled={isLocating}
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-full p-0 bg-emerald-50 border border-emerald-200 text-emerald-600 hover:bg-emerald-100 active:scale-95 transition-[background-color,transform,opacity] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer z-20"
                  title={isLocating ? t("hero.locating") : t("hero.currentLocation")}
                  aria-label={isLocating ? t("hero.locating") : t("hero.currentLocation")}
                >
                  {isLocating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600 flex-shrink-0" />
                  ) : (
                    <Locate className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                  )}
                </button>
              </div>
              {gpsLocationStatus === "in-pilot" && (
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 ml-1" role="status">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {locationQuery.trim().toLowerCase() === "koothattukulam"
                      ? t("hero.inKoothattukulamConfirmed")
                      : `${t("hero.inTownConfirmedPrefix")} ${activeTownLabel}`}
                  </span>
                </p>
              )}

              {/* Location Suggestions */}
              {showLocationDropdown && (
                <div
                  id="desktop-location-dropdown-list"
                  role="region"
                  aria-label={t("areaRequest.heading")}
                  onPointerDown={(e) => e.stopPropagation()}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="absolute top-[105%] left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg z-50 mt-1 transition-opacity duration-150 ease-out motion-reduce:transition-none"
                >
                  <LocationPilotDropdown
                    selectedLocation={locationQuery}
                    onSelectLocation={handleSelectTown}
                    onClose={() => setShowLocationDropdown(false)}
                    detectedRequestArea={detectedRequestArea}
                    gpsLocationStatus={gpsLocationStatus}
                    locationBadges={locationBadges}
                  />
                </div>
              )}
          </div>

          {/* Field 2: Job/Profession */}
          <div className="flex-1 flex flex-col items-start gap-1.5 relative z-20" ref={jobDropdownRef}>
            <label htmlFor="job-input" className="text-base font-bold text-gray-900 ml-1">
              2. {t("hero.jobLabel")}
            </label>
            <div className="relative w-full">
              <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-primary/80 pointer-events-none" />
              <input
                id="job-input"
                type="text"
                value={jobQuery}
                onChange={(e) => {
                  setJobQuery(e.target.value);
                  setShowLocationDropdown(false);
                  setShowJobDropdown(true);
                }}
                onFocus={() => {
                  setShowLocationDropdown(false);
                  setShowJobDropdown(true);
                }}
                placeholder=" "
                className="w-full bg-white border border-gray-200/90 hover:border-gray-300 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 rounded-xl pl-11 pr-10 py-3.5 text-sm font-semibold text-gray-900 outline-none transition-[border-color,box-shadow] shadow-md"
                autoComplete="off"
              />
              {!jobQuery && (
                <RotatingPlaceholder
                  examples={jobExamples}
                  className="absolute left-11 top-0 bottom-0 flex items-center text-sm text-gray-400 font-medium pointer-events-none transition-[opacity,transform] duration-700 ease-in-out z-10"
                />
              )}

              {/* Dropdown toggle button */}
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                    document.activeElement.blur();
                  }
                  setShowLocationDropdown(false);
                  setShowJobDropdown((prev) => !prev);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1 cursor-pointer flex items-center justify-center z-20"
                aria-label="Toggle Service List"
                aria-expanded={showJobDropdown}
                aria-haspopup="listbox"
                aria-controls="desktop-job-dropdown-list"
              >
                  {showJobDropdown ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Job Suggestions */}
              {showJobDropdown && (
                (() => {
                  const filtered = jobQuery.trim()
                    ? categoriesList.filter(cat => t(`categories.${cat.id}`).toLowerCase().includes(jobQuery.toLowerCase()))
                    : categoriesList;
                  if (filtered.length === 0) return null;
                  return (
                    <div 
                      id="desktop-job-dropdown-list"
                      role="listbox"
                      onPointerDown={(e) => e.stopPropagation()}
                      className="absolute top-[105%] left-0 right-0 bg-slate-50/98 border border-primary/20 rounded-xl shadow-xl overflow-hidden max-h-52 overflow-y-auto z-50 mt-1 transition-opacity duration-150 ease-out motion-reduce:transition-none
                      [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200/80 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-300">
                      {filtered.map((category) => {
                        const isAvailable = activeCategories.includes(category.id);
                        if (isAvailable) {
                          return (
                            <button
                              key={category.id}
                              role="option"
                              aria-selected={jobQuery.toLowerCase() === t(`categories.${category.id}`).toLowerCase()}
                              type="button"
                              onPointerDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                                  document.activeElement.blur();
                                }
                                setJobQuery(t(`categories.${category.id}`).split(" ")[0]);
                                setShowJobDropdown(false);
                              }}
                              className="w-full text-left px-4 py-2.5 hover:bg-primary/10 transition-colors flex items-center justify-between border-b border-gray-100 last:border-b-0 cursor-pointer"
                            >
                              <div className="flex items-center gap-3">
                                <span className="text-lg flex-shrink-0">{category.icon}</span>
                                <span className="font-semibold text-gray-900 text-sm">{t(`categories.${category.id}`)}</span>
                              </div>
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)] flex-shrink-0 mr-1" title={language === "en" ? "Available" : "ലഭ്യമാണ്"} />
                            </button>
                          );
                        }
                        return (
                          <div
                            key={category.id}
                            role="option"
                            aria-disabled="true"
                            className="w-full text-left px-4 py-2.5 flex items-center justify-between border-b border-zinc-100 last:border-b-0 bg-zinc-50/90 select-none cursor-not-allowed grayscale"
                          >
                            <div className="flex items-center gap-3">
                              <span className="text-lg flex-shrink-0 grayscale opacity-60">{category.icon}</span>
                              <span className="font-semibold text-zinc-500 text-sm">{t(`categories.${category.id}`)}</span>
                            </div>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-zinc-200/90 text-zinc-600">
                              {language === "en" ? "Coming Soon" : "ഉടൻ വരും"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              )}
            </div>

            {/* Action Button */}
            <button
              onClick={() => {
                onScrollToResults();
                const query = jobQuery.trim() || activeTownLabel;
                if (query) {
                  trackMetaConversion("Search", { search_string: query });
                }
              }}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 py-3.5 rounded-xl text-[15px] transition-[background-color,box-shadow,transform] shadow-[0_8px_20px_-6px_rgba(0,0,0,0.1)] hover:shadow-[0_12px_24px_-8px_rgba(0,0,0,0.15)] hover:-translate-y-0.5 active:translate-y-0 active:scale-95 flex items-center justify-center gap-2 cursor-pointer h-[52px] border-0 mt-4 sm:mt-0"
            >
              <UserSearch className="h-5 w-5" />
              {t("hero.searchBtn")}
            </button>
          </div>

        </div>

        {/* Right: Cartoon Illustration + City Background */}
        <div className="hidden lg:flex lg:col-span-5 relative h-[280px] items-end justify-center z-10">
          {/* 1st Image: City Background */}
          <Image
            src="/city-bg.png"
            alt=""
            aria-hidden="true"
            width={1024}
            height={448}
            loading="lazy"
            sizes="(min-width: 1024px) 42vw, 100vw"
            className="absolute inset-0 w-full h-[120%] object-cover object-bottom opacity-80 mix-blend-multiply pointer-events-none -z-10"
          />
          {/* 2nd Image: Workers */}
          <Image
            src="/workers_hero_illustration.png"
            alt="Local electricians, plumbers, and skilled tradespeople in Kerala"
            width={1024}
            height={1024}
            loading="lazy"
            sizes="(min-width: 1024px) 42vw, 100vw"
            className="w-full h-full object-contain relative z-10 scale-[1.02] origin-bottom"
          />
          {/* Trusted badge overlay */}
          <div className="absolute bottom-4 right-0 bg-white border border-gray-150 shadow-lg rounded-2xl p-2.5 px-3 flex items-center gap-2 z-20 hover:scale-[1.02] transition-transform">
            <div className="w-7 h-7 rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <BadgeCheck className="h-4.5 w-4.5" />
            </div>
            <div className="text-left leading-tight">
              <p className="text-[9px] uppercase font-bold text-gray-400 tracking-wider">Trusted by</p>
              <p className="text-xs text-primary font-extrabold mt-0.5">Local Community</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
