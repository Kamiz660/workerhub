"use client";

import Link from "next/link";
import { Users, X, ChevronRight, Plus, Loader2, HelpCircle, ArrowUpRight, MapPin } from "lucide-react";
import { WorkerCard } from "@/components/workers/worker-card";
import { EVENTS, GOOGLE_FORM_FEEDBACK_URL } from "@/lib/constants";
import type { Worker } from "@/lib/types";
import { useLanguage } from "@/context/language-context";

export interface LocationBadge {
  id?: string;
  value: string;
  count: number;
}

interface WorkerResultsProps {
  workers: Worker[];
  locationQuery: string;
  jobQuery: string;
  onClearFilters: () => void;
  isLoading?: boolean;
  locationBadges?: LocationBadge[];
  onLocationSelect?: (location: string) => void;
}

/**
 * Worker Results Section
 */
export function WorkerResults({
  workers,
  locationQuery,
  jobQuery,
  onClearFilters,
  isLoading = false,
  locationBadges,
  onLocationSelect,
}: WorkerResultsProps) {
  const { t, language } = useLanguage();
  const openModal = () =>
    window.dispatchEvent(new CustomEvent(EVENTS.OPEN_ADD_WORKER_MODAL));

  if (isLoading) {
    return (
      <section className="lg:col-span-9 flex flex-col gap-5" id="results-section">
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span className="ml-2 text-sm text-gray-500">{t("common.loading")}</span>
        </div>
      </section>
    );
  }

  const validWorkers = workers.filter((w) => {
    const name = w.name?.toLowerCase().trim() || "";
    return !name.includes("testuser") && !name.includes("test user") && name !== "test" && !name.startsWith("test");
  });

  const workerCountLabel = validWorkers.length === 1 
    ? t("results.countSingular") 
    : t("results.countPlural");

  // Format the "Showing {count} in {location}" subtext naturally
  const locationDisplay = locationQuery || (language === "en" ? "any location" : "എല്ലാ സ്ഥലങ്ങളും");
  const showingSubtext = language === "en"
    ? `- Showing ${validWorkers.length} in ${locationDisplay}`
    : `- ${locationDisplay}ൽ ${validWorkers.length} ${workerCountLabel} ലഭ്യമാണ്`;

  return (
    <section className="lg:col-span-9 flex flex-col gap-5" id="results-section">
      {locationBadges && locationBadges.length > 0 && onLocationSelect && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label={t("hero.locationLabel")}
          id="location-badges-bar"
        >
          {locationBadges.map((badge) => {
            const isSelected =
              locationQuery.trim().toLowerCase() === badge.value.toLowerCase();
            const translated = badge.id ? t(`hero.towns.${badge.id}`) : badge.value;
            const label =
              badge.id && translated !== `hero.towns.${badge.id}`
                ? translated
                : badge.value;
            return (
              <button
                key={badge.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onLocationSelect(badge.value)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-primary text-white border-primary shadow-xs"
                    : "bg-white text-slate-700 border-slate-200 hover:border-primary/40 hover:bg-primary/5"
                }`}
              >
                <MapPin
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isSelected ? "text-white" : "text-primary"
                  }`}
                />
                <span>{label}</span>
                <span
                  className={`text-[11px] font-bold ${
                    isSelected ? "text-white/90" : "text-slate-500"
                  }`}
                >
                  ({badge.count})
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className="flex items-center justify-between border-b border-gray-100 pb-2 sm:pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base sm:text-2xl font-bold text-gray-900 flex items-center gap-1.5 sm:gap-2">
            <Users className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
            <span className="hidden sm:inline">{t("results.title")}</span>
            <span className="sm:hidden">{validWorkers.length} {workerCountLabel}</span>
          </h2>
          <span className="hidden sm:inline text-xs sm:text-sm text-gray-500">
            {showingSubtext}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {(jobQuery || locationQuery !== "Koothattukulam") && (
            <button
              onClick={onClearFilters}
              className="text-xs font-semibold text-primary hover:text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <X className="h-3 w-3" />
              {t("results.clearFilters")}
            </button>
          )}
          <Link
            href="/workers"
            className="hidden sm:flex text-xs sm:text-sm font-bold text-primary hover:text-primary hover:underline items-center gap-1 cursor-pointer"
          >
            {language === "en" ? "View all" : "എല്ലാം കാണുക"} <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {validWorkers.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {validWorkers.map((worker) => (
            <WorkerCard key={worker.id} worker={worker} />
          ))}

          {/* Extra 'List Your Service' card as the tail card of the grid */}
          <button
            type="button"
            className="bg-white border-2 border-dashed border-slate-200 hover:border-primary/40 hover:bg-primary/[0.02] rounded-3xl shadow-sm hover:shadow-md transition-all duration-300 active:scale-[0.98] active:duration-75
              p-6 flex flex-col items-center justify-center gap-3.5
              min-h-[260px] w-full h-full
              cursor-pointer group"
            onClick={openModal}
          >
            <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors shadow-xs">
              <Plus className="h-6 w-6" />
            </div>
            <div className="text-center">
              <span className="text-sm font-extrabold text-gray-900 group-hover:text-primary transition-colors inline-flex items-center gap-1.5 justify-center w-full">
                {t("results.tailCardTitle")}
                <span className="text-[9px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-full border border-emerald-100/50">{t("common.alwaysFree")}</span>
              </span>
              <p className="text-xs text-gray-500 mt-1.5 max-w-[200px] mx-auto leading-relaxed">
                {t("results.tailCardDesc")}
              </p>
            </div>
          </button>
        </div>
      ) : (
        <div className="text-center py-12 bg-white rounded-2xl border border-dashed border-gray-200/80 shadow-sm">
          <div className="text-4xl mb-3">🔍</div>
          <h3 className="text-base font-bold text-gray-900 mb-1">
            {t("results.noResults")}
          </h3>
          <p className="text-gray-500 text-xs sm:text-sm max-w-sm mx-auto mb-4">
            {t("results.noResultsDesc")}
          </p>
          <button
            onClick={onClearFilters}
            className="bg-primary hover:bg-primary/90 text-white font-semibold px-4 py-2 rounded-lg text-sm transition-colors flex items-center gap-1.5 mx-auto cursor-pointer"
          >
            <X className="h-4 w-4" />
            {t("results.clearFilters")}
          </button>
        </div>
      )}

      {/* Mobile-Only Feedback Card: "Something missing?" */}
      <div className="sm:hidden mt-2 bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs text-center flex flex-col items-center">
        <div className="relative w-10 h-10 rounded-full bg-slate-100 border border-slate-200/80 flex items-center justify-center text-primary mb-2.5 shadow-2xs">
          <span className="absolute -inset-0.5 rounded-full bg-primary/10 animate-pulse motion-reduce:animate-none pointer-events-none" />
          <HelpCircle className="h-5 w-5 relative z-10" />
        </div>
        <h3 className="text-sm font-bold text-slate-900 tracking-tight">
          {t("feedback.missingTitle")}
        </h3>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed max-w-xs mx-auto">
          {t("feedback.missingDesc")}
        </p>
        <a
          href={GOOGLE_FORM_FEEDBACK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative overflow-hidden mt-3.5 inline-flex items-center justify-center gap-1.5 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white font-bold text-xs py-2.5 px-5 rounded-xl shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer"
        >
          <span className="absolute inset-0 -translate-x-[200%] animate-[shimmer_4.5s_ease-in-out_1.2s_infinite] motion-reduce:animate-none bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none skew-x-12" />
          <span className="relative z-10">{t("feedback.missingAction")}</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-300 relative z-10 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </a>
      </div>
    </section>
  );
}
