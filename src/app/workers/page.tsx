import type { Metadata } from "next";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { WorkersDirectoryClient } from "@/features/workers/components/workers-directory-client";
import { getAllWorkersServer } from "@/services/workers-server";
import { getQualifyingTradeLocationPairs } from "@/lib/seo";

export const dynamic = "force-dynamic";

interface WorkersPageProps {
  searchParams: Promise<{ search?: string; category?: string }>;
}

export async function generateMetadata({
  searchParams,
}: WorkersPageProps): Promise<Metadata> {
  const { search = "", category = "all" } = await searchParams;
  const hasFilters = Boolean(search.trim() || (category && category !== "all"));

  return {
    title: "Browse Local Electricians, Plumbers & Skilled Workers",
    description:
      "Search verified local electricians, plumbers, carpenters, painters, and technicians across Koothattukulam and nearby Kerala towns. Contact workers directly by phone or WhatsApp.",
    alternates: {
      canonical: "/workers",
    },
    robots: hasFilters
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default async function WorkersPage({ searchParams }: WorkersPageProps) {
  const { search = "", category = "all" } = await searchParams;
  const { workers } = await getAllWorkersServer(false);
  const qualifyingPages = getQualifyingTradeLocationPairs(workers);

  return (
    <div className="min-h-screen bg-gray-50/30">
      <section className="bg-white border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Browse Local Workers in Kerala
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
            Call or message trusted electricians, plumbers, and skilled tradespeople directly with zero commission.
            {" "}
            <span className="text-slate-500">
              പ്രാദേശിക തൊഴിലാളികളെ തിരയൂ, നേരിട്ട് വിളിക്കൂ.
            </span>
          </p>

          {qualifyingPages.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-4">
              {qualifyingPages.map((pair) => (
                <Link
                  key={`${pair.trade.slug}-${pair.locationSlug}`}
                  href={`/services/${pair.trade.slug}/${pair.locationSlug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/5 hover:bg-primary/10 border border-primary/15 px-3 py-1.5 rounded-full transition-colors"
                >
                  <MapPin className="h-3 w-3" />
                  <span>
                    {pair.trade.pluralEn} in {pair.locationName}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <WorkersDirectoryClient
        initialWorkers={workers}
        initialSearch={search}
        initialCategory={category}
      />
    </div>
  );
}
