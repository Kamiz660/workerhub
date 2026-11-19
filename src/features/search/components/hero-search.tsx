"use client";

import { useRef, useEffect } from "react";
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
  Check,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/language-context";
import { trackMetaConversion } from "@/lib/meta-tracker";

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

const popularTownsEn = [
  "Koothattukulam", "Muvattupuzha", "Piravom", "Thodupuzha", "Perumbavoor", "Kolenchery",
];

const popularTownsMl = [
  "കൂത്താട്ടുകുളം", "മൂവാറ്റുപുഴ", "പിറവം", "തൊടുപുഴ", "പെരുമ്പാവൂർ", "കോലഞ്ചേരി",
];

const activeTowns = ["koothattukulam", "കൂത്താട്ടുകുളം"];
const activeCategories = ["electrician", "plumber"];

interface HeroSearchProps {
  locationQuery: string;
  setLocationQuery: (value: string) => void;
  jobQuery: string;
  setJobQuery: (value: string) => void;
  showLocationDropdown: boolean;
  setShowLocationDropdown: (value: boolean | ((prev: boolean) => boolean)) => void;
  showJobDropdown: boolean;
  setShowJobDropdown: (value: boolean | ((prev: boolean) => boolean)) => void;
  placeholderIndex: number;
  placeholderVisible: boolean;
  isLocating: boolean;
  onGetCurrentLocation: () => void;
  onScrollToResults: () => void;
}

const locationExamplesEn = ["Koothattukulam", "Muvattupuzha", "Piravom", "Thodupuzha", "Perumbavoor"];
const locationExamplesMl = ["കൂത്താട്ടുകുളം", "മൂവാറ്റുപുഴ", "പിറവം", "തൊടുപുഴ", "പെരുമ്പാവൂർ"];

const jobExamplesEn = ["Plumber", "Electrician", "Carpenter", "Painter", "Mechanic"];
const jobExamplesMl = ["പ്ലംബർ", "ഇലക്ട്രീഷ്യൻ", "കാർപെന്റർ", "പെയിന്റർ", "ടെക്നീഷ്യൻ"];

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
  placeholderIndex,
  placeholderVisible,
  isLocating,
  onGetCurrentLocation,
  onScrollToResults,
}: HeroSearchProps) {
  const { language, t } = useLanguage();
  const locationDropdownRef = useRef<HTMLDivElement>(null);
  const jobDropdownRef = useRef<HTMLDivElement>(null);

  const towns = language === "en" ? popularTownsEn : popularTownsMl;
  const locationExamples = language === "en" ? locationExamplesEn : locationExamplesMl;
  const jobExamples = language === "en" ? jobExamplesEn : jobExamplesMl;

  // Handle outside clicks and keyboard navigation for dropdowns
  // Uses pointerdown (same event type as toggle buttons) so stopPropagation
  // from toggle buttons prevents this handler from running on the same tap.
  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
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
    document.addEventListener("pointerdown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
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
          <img
            src="/mobile_map_illustration.png"
            alt="Local Workers"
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
            <input
              id="location-input-mobile"
              type="text"
              value={locationQuery}
              onChange={(e) => {
                setLocationQuery(e.target.value);
                setShowJobDropdown(false);
                setShowLocationDropdown(true);
              }}
              onFocus={() => {
                setShowJobDropdown(false);
                setShowLocationDropdown(true);
              }}
              placeholder=" "
              className="w-full bg-white border border-gray-200/90 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 rounded-xl pl-11 pr-[145px] py-3.5 text-sm font-semibold text-gray-900 outline-none transition-all shadow-sm"
              autoComplete="off"
            />
            {!locationQuery && (
              <span
                className="absolute left-11 top-0 bottom-0 flex items-center text-sm text-gray-400 font-medium pointer-events-none transition-all duration-700 ease-in-out"
                style={{ opacity: placeholderVisible ? 1 : 0, transform: `translateY(${placeholderVisible ? '0px' : '-6px'})` }}
              >
                {locationExamples[placeholderIndex]}
              </span>
            )}

            {/* Location Dropdown toggle button */}
            <button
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
              className="absolute right-[120px] top-0 bottom-0 w-9 text-gray-400 hover:text-gray-600 active:text-primary transition-colors cursor-pointer flex items-center justify-center z-30"
              aria-label="Toggle Location List"
              aria-expanded={showLocationDropdown}
              aria-haspopup="listbox"
              aria-controls="mobile-location-dropdown-list"
            >
              {showLocationDropdown ? (
                <ChevronUp className="h-4.5 w-4.5" />
              ) : (
                <ChevronDown className="h-4.5 w-4.5" />
              )}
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
                onGetCurrentLocation();
              }}
              disabled={isLocating}
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 text-[11px] font-bold hover:bg-emerald-100 active:scale-95 transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer z-30"
            >
              {isLocating ? t("hero.locating") : t("hero.currentLocation")}
            </button>

            {/* Location Suggestions Dropdown */}
            {showLocationDropdown && (
              (() => {
                const filteredTowns = locationQuery.trim()
                  ? towns.filter(t => t.toLowerCase().includes(locationQuery.toLowerCase()))
                  : towns;
                if (filteredTowns.length === 0) return null;
                return (
                  <div 
                    id="mobile-location-dropdown-list"
                    role="listbox"
                    onPointerDown={(e) => e.stopPropagation()}
                    className="absolute top-[105%] left-0 right-0 w-full bg-slate-50/98 border border-primary/20 rounded-xl shadow-xl z-50 overflow-hidden max-h-52 overflow-y-auto mt-1 transition-opacity duration-150 ease-out motion-reduce:transition-none
                    [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200/80 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-300">
                    {filteredTowns.map((town) => {
                      const isAvailable = activeTowns.includes(town.toLowerCase());
                      if (isAvailable) {
                        return (
                          <button
                            key={town}
                            role="option"
                            aria-selected={locationQuery.toLowerCase() === town.toLowerCase()}
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                                document.activeElement.blur();
                              }
                              setLocationQuery(town);
                              setShowLocationDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2.5 hover:bg-primary/10 transition-colors text-xs font-bold text-gray-900 border-b border-gray-100 last:border-b-0 flex items-center justify-between cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <MapPin className="h-3.5 w-3.5 text-primary" /> {town}
                            </span>
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)] flex-shrink-0 mr-1" title={language === "en" ? "Available" : "ലഭ്യമാണ്"} />
                          </button>
                        );
                      }
                      return (
                        <div
                          key={town}
                          role="option"
                          aria-disabled="true"
                          className="w-full text-left px-4 py-2.5 text-xs font-semibold text-zinc-500 border-b border-zinc-100 last:border-b-0 flex items-center justify-between bg-zinc-50/90 select-none cursor-not-allowed grayscale"
                        >
                          <span className="flex items-center gap-2 text-zinc-500">
                            <MapPin className="h-3.5 w-3.5 text-zinc-400" /> {town}
                          </span>
                          <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-zinc-200/90 text-zinc-600">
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
              className="w-full bg-white border border-gray-200/90 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 rounded-xl pl-11 pr-20 py-3.5 text-sm text-left transition-all shadow-sm flex items-center justify-between cursor-pointer"
              aria-label="Select Service"
              aria-expanded={showJobDropdown}
              aria-haspopup="listbox"
              aria-controls="mobile-job-dropdown-list"
            >
              <span className={jobQuery ? "font-bold text-gray-900 truncate" : "font-medium text-gray-400 truncate"}>
                {jobQuery || t("hero.selectService")}
              </span>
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
                {/* All Services Reset Option */}
                <button
                  role="option"
                  aria-selected={!jobQuery}
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setJobQuery("");
                    setShowJobDropdown(false);
                  }}
                  className={`w-full text-left px-4 py-2.5 hover:bg-primary/10 transition-colors flex items-center justify-between border-b border-gray-100 cursor-pointer ${
                    !jobQuery ? "bg-primary/5 text-primary font-bold" : "text-gray-900 font-semibold"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span className="text-base flex-shrink-0">⚡</span>
                    <span className="text-sm">{t("hero.allServices")}</span>
                  </div>
                  {!jobQuery && (
                    <Check className="h-4 w-4 text-primary flex-shrink-0 mr-1" />
                  )}
                </button>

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
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setJobQuery(categoryLabel);
                          setShowJobDropdown(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 hover:bg-primary/10 transition-colors flex items-center justify-between border-b border-gray-100 last:border-b-0 cursor-pointer ${
                          isSelected ? "bg-primary/5" : ""
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-lg flex-shrink-0">{category.icon}</span>
                          <span className={`text-sm ${isSelected ? "font-bold text-primary" : "font-semibold text-gray-900"}`}>
                            {t(`categories.${category.id}`)}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)] flex-shrink-0" title={language === "en" ? "Available" : "ലഭ്യമാണ്"} />
                          {isSelected && <Check className="h-4 w-4 text-primary flex-shrink-0" />}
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
        </div>

        <button
          onClick={() => {
            onScrollToResults();
            const query = jobQuery.trim() || locationQuery.trim();
            if (query) {
              trackMetaConversion("Search", { search_string: query });
            }
          }}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-4 rounded-xl text-[15px] transition-all shadow-[0_8px_16px_-6px_rgba(0,0,0,0.1)] active:scale-[0.98] flex items-center justify-center gap-2 border-0 cursor-pointer relative z-10"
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
  placeholderIndex,
  placeholderVisible,
  isLocating,
  onGetCurrentLocation,
  onScrollToResults,
}: HeroSearchProps) {
  const { language, t } = useLanguage();
  const locationDropdownRef = useRef<HTMLDivElement>(null);
  const jobDropdownRef = useRef<HTMLDivElement>(null);

  const towns = language === "en" ? popularTownsEn : popularTownsMl;
  const locationExamples = language === "en" ? locationExamplesEn : locationExamplesMl;
  const jobExamples = language === "en" ? jobExamplesEn : jobExamplesMl;
  const isMinimized = isLocating || locationQuery.trim() !== "";

  // Handle outside clicks and keyboard navigation for dropdowns
  // Uses pointerdown (same event type as toggle buttons) so stopPropagation
  // from toggle buttons prevents this handler from running on the same tap.
  useEffect(() => {
    function handleClickOutside(event: PointerEvent) {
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
    document.addEventListener("pointerdown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [setShowLocationDropdown, setShowJobDropdown]);

  return (
    <section className="bg-gradient-to-b from-primary/10/70 to-[#fcfdff] border-b border-gray-100/60 relative z-30 pt-4 sm:pt-10 pb-10 sm:pb-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center relative">

        {/* Left: Heading & Search Box */}
        <div className="lg:col-span-7 text-left relative z-20">
          {language === "en" ? (
            <h1 className="text-3xl sm:text-[3rem] font-extrabold text-slate-900 tracking-tighter leading-[1.1] flex flex-wrap items-center">
              Find Trusted Local <span className="text-primary mx-1 sm:mx-2">Workers</span> Near You
              <span className="inline-flex items-center justify-center ml-1 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/10 text-primary shadow-sm border border-primary/20">
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
            </h1>
          ) : (
            <h1 className="text-3xl sm:text-[2.5rem] font-extrabold text-slate-900 tracking-tighter leading-[1.2] flex flex-wrap items-center">
              <span className="whitespace-nowrap">അടുത്തുള്ള <span className="text-primary mx-1 sm:mx-2">തൊഴിലാളികളെ</span></span> കണ്ടെത്തൂ
              <span className="inline-flex items-center justify-center ml-2 w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/10 text-primary shadow-sm border border-primary/20">
                <MapPin className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
            </h1>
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
                <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-primary/80 pointer-events-none" />
                <input
                  id="location-input"
                  type="text"
                  value={locationQuery}
                  onChange={(e) => {
                    setLocationQuery(e.target.value);
                    setShowJobDropdown(false);
                    setShowLocationDropdown(true);
                  }}
                  onFocus={() => {
                    setShowJobDropdown(false);
                    setShowLocationDropdown(true);
                  }}
                  placeholder=" "
                  className={`w-full bg-white border border-gray-200/90 hover:border-gray-300 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 rounded-xl pl-11 py-3.5 text-sm font-semibold text-gray-900 outline-none transition-all duration-300 shadow-md ${
                    isMinimized ? "pr-12" : "pr-[46%]"
                  }`}
                  autoComplete="off"
                />
                {!locationQuery && (
                  <span
                    className="absolute left-11 top-0 bottom-0 flex items-center text-sm text-gray-400 font-medium pointer-events-none transition-all duration-700 ease-in-out z-10"
                    style={{ opacity: placeholderVisible ? 1 : 0, transform: `translateY(${placeholderVisible ? '0px' : '-6px'})` }}
                  >
                    {locationExamples[placeholderIndex]}
                  </span>
                )}
                
                {/* Location Dropdown toggle button */}
                <button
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
                  className={`absolute top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors p-1 cursor-pointer flex items-center justify-center z-20 ${
                    isMinimized ? "right-11" : "right-[130px]"
                  }`}
                  aria-label="Toggle Location List"
                  aria-expanded={showLocationDropdown}
                  aria-haspopup="listbox"
                  aria-controls="desktop-location-dropdown-list"
                >
                  {showLocationDropdown ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {/* Current Location Capsule / Icon */}
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                      document.activeElement.blur();
                    }
                    onGetCurrentLocation();
                  }}
                  disabled={isLocating}
                  className={`absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center justify-center bg-emerald-50 border border-emerald-200 text-emerald-600 font-bold hover:bg-emerald-100 active:scale-95 transition-all duration-300 ease-out disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer z-20 overflow-hidden ${
                    isMinimized 
                      ? "w-8 h-8 rounded-full p-0" 
                      : "px-3 py-1.5 rounded-xl max-w-[44%] w-auto"
                  }`}
                  title={isMinimized ? t("hero.currentLocation") : undefined}
                >
                  {isMinimized && (
                    isLocating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-600 flex-shrink-0" />
                    ) : (
                      <Locate className="h-3.5 w-3.5 text-emerald-600 flex-shrink-0" />
                    )
                  )}
                  <span 
                    className={`transition-all duration-300 ease-out truncate font-bold text-[11px] ${
                      isMinimized 
                        ? "max-w-0 opacity-0" 
                        : "max-w-[120px] opacity-100"
                    }`}
                  >
                    {isLocating ? t("hero.locating") : t("hero.currentLocation")}
                  </span>
                </button>
              </div>

              {/* Location Suggestions */}
              {showLocationDropdown && (
                (() => {
                  const filteredTowns = locationQuery.trim()
                    ? towns.filter(t => t.toLowerCase().includes(locationQuery.toLowerCase()))
                    : towns;
                  if (filteredTowns.length === 0) return null;
                  return (
                    <div 
                      id="desktop-location-dropdown-list"
                      role="listbox"
                      onPointerDown={(e) => e.stopPropagation()}
                      className="absolute top-[105%] left-0 right-0 bg-slate-50/98 border border-primary/20 rounded-xl shadow-xl overflow-hidden max-h-52 overflow-y-auto z-50 mt-1 transition-opacity duration-150 ease-out motion-reduce:transition-none
                      [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200/80 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-slate-300">
                    {filteredTowns.map((town) => {
                      const isAvailable = activeTowns.includes(town.toLowerCase());
                      if (isAvailable) {
                        return (
                          <button
                            key={town}
                            role="option"
                            aria-selected={locationQuery.toLowerCase() === town.toLowerCase()}
                            type="button"
                            onPointerDown={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) {
                                document.activeElement.blur();
                              }
                              setLocationQuery(town);
                              setShowLocationDropdown(false);
                            }}
                            className="w-full text-left px-4 py-2.5 hover:bg-primary/10 transition-colors text-sm font-bold text-gray-900 border-b border-gray-100 last:border-b-0 flex items-center justify-between cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              <MapPin className="h-3.5 w-3.5 text-primary" /> {town}
                            </span>
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.7)] flex-shrink-0 mr-1" title={language === "en" ? "Available" : "ലഭ്യമാണ്"} />
                          </button>
                        );
                      }
                      return (
                        <div
                          key={town}
                          role="option"
                          aria-disabled="true"
                          className="w-full text-left px-4 py-2.5 text-sm font-semibold text-zinc-500 border-b border-zinc-100 last:border-b-0 flex items-center justify-between bg-zinc-50/90 select-none cursor-not-allowed grayscale"
                        >
                          <span className="flex items-center gap-2 text-zinc-500">
                            <MapPin className="h-3.5 w-3.5 text-zinc-400" /> {town}
                          </span>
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
                className="w-full bg-white border border-gray-200/90 hover:border-gray-300 focus:border-primary/50 focus:ring-2 focus:ring-primary/20 rounded-xl pl-11 pr-10 py-3.5 text-sm font-semibold text-gray-900 outline-none transition-all shadow-md"
                autoComplete="off"
              />
              {!jobQuery && (
                <span
                  className="absolute left-11 top-0 bottom-0 flex items-center text-sm text-gray-400 font-medium pointer-events-none transition-all duration-700 ease-in-out z-10"
                  style={{ opacity: placeholderVisible ? 1 : 0, transform: `translateY(${placeholderVisible ? '0px' : '-6px'})` }}
                >
                  {jobExamples[placeholderIndex]}
                </span>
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
                const query = jobQuery.trim() || locationQuery.trim();
                if (query) {
                  trackMetaConversion("Search", { search_string: query });
                }
              }}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-8 py-3.5 rounded-xl text-[15px] transition-all shadow-[0_8px_20px_-6px_rgba(0,0,0,0.1)] hover:shadow-[0_12px_24px_-8px_rgba(0,0,0,0.15)] hover:-translate-y-0.5 active:translate-y-0 active:scale-95 flex items-center justify-center gap-2 cursor-pointer h-[52px] border-0 mt-4 sm:mt-0"
            >
              <UserSearch className="h-5 w-5" />
              {t("hero.searchBtn")}
            </button>
          </div>

        </div>

        {/* Right: Cartoon Illustration + City Background */}
        <div className="hidden lg:flex lg:col-span-5 relative h-[280px] items-end justify-center z-10">
          {/* 1st Image: City Background */}
          <img
            src="/city-bg.png"
            alt="City Skyline"
            className="absolute inset-0 w-full h-[120%] object-cover object-bottom opacity-80 mix-blend-multiply pointer-events-none -z-10"
          />
          {/* 2nd Image: Workers */}
          <img
            src="/workers_hero_illustration.png"
            alt="Local Workers"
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
