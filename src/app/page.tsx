import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { HomeClient } from "@/features/home/components/home-client";
import { ValueProps } from "@/features/home/components/value-props";
import { getAllWorkersServer } from "@/services/workers-server";
import { getQualifyingTradeLocationPairs } from "@/lib/seo";

export const revalidate = 60;

export const metadata: Metadata = {
  title: {
    absolute:
      "WorkerHub - Find Local Electricians, Plumbers & Skilled Workers in Koothattukulam",
  },
  description:
    "Browse verified local electricians, plumbers, carpenters, and tradespeople in Koothattukulam and nearby Kerala towns. Call or WhatsApp workers directly with zero commission.",
  alternates: {
    canonical: "/",
  },
};

export default async function HomePage() {
  const { workers: allWorkers, source } = await getAllWorkersServer(false);
  const qualifyingPages = getQualifyingTradeLocationPairs(allWorkers);

  return (
    <HomeClient
      initialWorkers={allWorkers}
      initialDataComplete={source === "supabase"}
    >
      {qualifyingPages.length > 0 && (
        <section
          aria-label="Local trade directory by town"
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-6"
        >
          <div className="bg-white border border-slate-200/80 rounded-2xl p-5 sm:p-6 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900">
                  Local Trade Directory by Area
                </h2>
                <p className="text-xs text-slate-600 mt-1">
                  കൂത്താട്ടുകുളത്തും സമീപ പ്രദേശങ്ങളിലുമുള്ള ഇലക്ട്രീഷ്യൻ, പ്ലംബർ, പ്രാദേശിക തൊഴിലാളികൾ — ഇടനിലക്കാരില്ലാതെ നേരിട്ട് വിളിക്കാം.
                </p>
                <p className="sr-only">
                  Find direct phone and WhatsApp contact numbers for local electricians and plumbers in and near Koothattukulam, including Palakuzha, Elanji, and Thirumarady, with zero commission.
                </p>
              </div>
              <Link
                href="/workers"
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline shrink-0"
              >
                <span>Browse all local workers</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="flex flex-wrap gap-2">
              {qualifyingPages.map((pair) => (
                <Link
                  key={`${pair.trade.slug}-${pair.locationSlug}`}
                  href={`/services/${pair.trade.slug}/${pair.locationSlug}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-primary/5 border border-slate-200/80 hover:border-primary/30 text-xs font-semibold text-slate-800 transition-colors"
                >
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  <span>
                    {pair.trade.pluralEn} in {pair.locationName}
                  </span>
                  <span className="text-slate-400">({pair.workers.length})</span>
                  <span className="sr-only">
                    {" "}
                    - {pair.locationMlName} {pair.trade.mlPlural}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
      <ValueProps />
    </HomeClient>
  );
}
