import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  MapPin,
  PhoneCall,
  ShieldCheck,
} from "lucide-react";
import { WorkerCard } from "@/components/workers/worker-card";
import { getAllWorkersServer } from "@/services/workers-server";
import {
  buildBreadcrumbJsonLd,
  buildLandingPageJsonLd,
  getQualifyingTradeLocationPairs,
  getSiteUrl,
  safeJsonLdStringify,
} from "@/lib/seo";

export const revalidate = 3600;

interface ServiceLocationPageProps {
  params: Promise<{ trade: string; location: string }>;
}

export async function generateStaticParams() {
  try {
    const { workers } = await getAllWorkersServer(false);
    return getQualifyingTradeLocationPairs(workers).map((pair) => ({
      trade: pair.trade.slug,
      location: pair.locationSlug,
    }));
  } catch {
    // Defer to on-demand ISR if Supabase is unreachable during build
    return [];
  }
}

export async function generateMetadata({
  params,
}: ServiceLocationPageProps): Promise<Metadata> {
  const { trade: tradeSlug, location: locationSlug } = await params;
  const { workers } = await getAllWorkersServer(false);
  const qualifying = getQualifyingTradeLocationPairs(workers).find(
    (pair) =>
      pair.trade.slug === tradeSlug.toLowerCase() &&
      pair.locationSlug === locationSlug.toLowerCase()
  );

  if (!qualifying) {
    return {
      title: "Local Services Not Found",
      robots: { index: false, follow: false },
    };
  }

  const canonicalPath = `/services/${qualifying.trade.slug}/${qualifying.locationSlug}`;
  const title = `${qualifying.trade.pluralEn} in ${qualifying.locationName} - Direct Contact & Phone Numbers`;
  const description = `Find ${qualifying.workers.length} local ${qualifying.trade.pluralEn.toLowerCase()} in ${qualifying.locationName}, ${qualifying.district}, ${qualifying.state}. ${qualifying.trade.overview} Call or WhatsApp directly with zero commission.`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      title: `${title} | WorkerHub`,
      description,
      type: "website",
      url: canonicalPath,
    },
  };
}

export default async function ServiceLocationPage({
  params,
}: ServiceLocationPageProps) {
  const { trade: tradeSlug, location: locationSlug } = await params;
  const { workers } = await getAllWorkersServer(false);
  const allQualifying = getQualifyingTradeLocationPairs(workers);

  const current = allQualifying.find(
    (pair) =>
      pair.trade.slug === tradeSlug.toLowerCase() &&
      pair.locationSlug === locationSlug.toLowerCase()
  );

  if (!current) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const pageUrl = `${siteUrl}/services/${current.trade.slug}/${current.locationSlug}`;

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: siteUrl },
    { name: "Workers", url: `${siteUrl}/workers` },
    {
      name: `${current.trade.pluralEn} in ${current.locationName}`,
      url: pageUrl,
    },
  ]);

  const collectionJsonLd = buildLandingPageJsonLd(current, siteUrl);

  // Aggregate unique real services offered by listed workers
  const offeredServices = Array.from(
    new Set(
      current.workers
        .flatMap((w) => w.services ?? [])
        .map((s) => s.trim())
        .filter(Boolean)
    )
  ).slice(0, 8);

  const serviceHighlights =
    offeredServices.length > 0 ? offeredServices : current.trade.commonTasks;

  // Related qualifying pages for internal linking (no broken/empty targets)
  const otherTradesSameTown = allQualifying.filter(
    (pair) =>
      pair.locationSlug === current.locationSlug &&
      pair.trade.slug !== current.trade.slug
  );

  const sameTradeNearbyTowns = allQualifying.filter(
    (pair) =>
      pair.trade.slug === current.trade.slug &&
      pair.locationSlug !== current.locationSlug &&
      (current.nearbySlugs.length === 0 ||
        current.nearbySlugs.includes(pair.locationSlug))
  );

  return (
    <div className="bg-[#f5f8fc] min-h-screen">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLdStringify(collectionJsonLd) }}
      />

      {/* Header Banner */}
      <section className="bg-white border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
          {/* Breadcrumb Navigation */}
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-4 flex-wrap"
          >
            <Link href="/" className="hover:text-primary transition-colors">
              Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <Link href="/workers" className="hover:text-primary transition-colors">
              Workers
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-900 font-semibold">
              {current.trade.pluralEn} in {current.locationName}
            </span>
          </nav>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-full mb-3">
              <MapPin className="h-3.5 w-3.5" />
              <span>
                {current.locationName}, {current.district} ({current.workers.length} local{" "}
                {current.workers.length === 1
                  ? current.trade.singularEn.toLowerCase()
                  : current.trade.pluralEn.toLowerCase()}
                )
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              {current.trade.pluralEn} in {current.locationName}
            </h1>

            {/* Natural Bilingual Malayalam Summary for Local Search */}
            <p className="text-sm sm:text-base font-medium text-primary mt-2">
              {current.locationMlName} പ്രദേശത്തെ {current.trade.mlPlural} — ഇടനിലക്കാരില്ലാതെ നേരിട്ട് വിളിക്കാം
            </p>

            <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
              {current.trade.overview} Serving {current.areaContext}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
        {/* Listed Workers Grid */}
        <section aria-label="Available workers">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Available {current.trade.pluralEn} Serving {current.locationName}
            </h2>
            <Link
              href="/workers"
              className="text-xs sm:text-sm font-semibold text-primary hover:underline inline-flex items-center gap-1"
            >
              <span>All trades</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {current.workers.map((worker) => (
              <WorkerCard key={worker.id} worker={worker} />
            ))}
          </div>
        </section>

        {/* Genuine Local Service & Area Information */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mb-3">
              Services Offered in {current.locationName}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mb-4 leading-relaxed">
              Based on the {current.workers.length} {current.trade.pluralEn.toLowerCase()} listed in {current.locationName}, common services available for home and shop visits include:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {serviceHighlights.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-800 bg-slate-50 border border-slate-200/70 rounded-xl px-3.5 py-2.5"
                >
                  <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              How Direct Contact Works
            </h2>
            <div className="space-y-3 text-xs sm:text-sm text-slate-600">
              <div className="flex items-start gap-2.5">
                <PhoneCall className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                <p>
                  Call or WhatsApp any {current.trade.singularEn.toLowerCase()} directly from their profile or card. No sign-up wall or middleman fee.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <p>
                  Discuss job scope, visit timing, and pricing directly with the worker covering {current.locationName}.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Internal Cross-Links to Other Qualifying Trades & Towns */}
        {(otherTradesSameTown.length > 0 || sameTradeNearbyTowns.length > 0) && (
          <section className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs space-y-5">
            {otherTradesSameTown.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-slate-900 mb-3">
                  Other Trades in {current.locationName}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {otherTradesSameTown.map((pair) => (
                    <Link
                      key={pair.trade.slug}
                      href={`/services/${pair.trade.slug}/${pair.locationSlug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-primary/5 border border-slate-200 hover:border-primary/30 px-3.5 py-2 rounded-xl transition-colors"
                    >
                      <span>
                        {pair.trade.pluralEn} in {pair.locationName}
                      </span>
                      <span className="text-slate-400">({pair.workers.length})</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {sameTradeNearbyTowns.length > 0 && (
              <div>
                <h2 className="text-sm font-bold text-slate-900 mb-3">
                  {current.trade.pluralEn} in Nearby Towns
                </h2>
                <div className="flex flex-wrap gap-2">
                  {sameTradeNearbyTowns.map((pair) => (
                    <Link
                      key={pair.locationSlug}
                      href={`/services/${pair.trade.slug}/${pair.locationSlug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 bg-slate-50 hover:bg-primary/5 border border-slate-200 hover:border-primary/30 px-3.5 py-2 rounded-xl transition-colors"
                    >
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      <span>
                        {pair.trade.pluralEn} in {pair.locationName}
                      </span>
                      <span className="text-slate-400">({pair.workers.length})</span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
