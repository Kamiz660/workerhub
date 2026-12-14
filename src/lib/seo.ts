import type { Worker, WorkerCategory } from "@/lib/types";
import { SUPPORT_EMAIL } from "@/lib/constants";

export const MIN_WORKERS_FOR_LANDING_PAGE = 2;

export interface TradeSeoConfig {
  category: WorkerCategory;
  slug: string;
  singularEn: string;
  pluralEn: string;
  mlName: string;
  mlPlural: string;
  schemaType: string;
  serviceType: string;
  overview: string;
  commonTasks: string[];
}

export interface TownSeoConfig {
  slug: string;
  name: string;
  mlName: string;
  district: string;
  state: string;
  areaContext: string;
  nearbySlugs: string[];
}

export interface QualifyingTradeLocation {
  trade: TradeSeoConfig;
  locationSlug: string;
  locationName: string;
  locationMlName: string;
  district: string;
  state: string;
  areaContext: string;
  nearbySlugs: string[];
  workers: Worker[];
}

/**
 * Resolve the canonical site origin.
 * Never falls back to localhost in production so canonical URLs and sitemaps
 * cannot silently emit incorrect localhost links.
 */
export function getSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  const vercelPreview = process.env.VERCEL_URL?.trim();

  const raw =
    explicit ||
    (vercelProd ? `https://${vercelProd}` : "") ||
    (vercelPreview ? `https://${vercelPreview}` : "");

  if (!raw) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "NEXT_PUBLIC_SITE_URL (or VERCEL_PROJECT_PRODUCTION_URL / VERCEL_URL) must be configured in production for canonical URLs and sitemaps."
      );
    }
    return "http://localhost:3000";
  }

  const normalized = raw.replace(/\/+$/, "");
  // Validate URL syntax early
  new URL(normalized);
  return normalized;
}

export function buildAbsoluteUrl(path: string): string {
  const base = getSiteUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${cleanPath === "/" ? "" : cleanPath}`;
}

export const TRADE_CATALOG: TradeSeoConfig[] = [
  {
    category: "electrician",
    slug: "electricians",
    singularEn: "Electrician",
    pluralEn: "Electricians",
    mlName: "ഇലക്ട്രീഷ്യൻ",
    mlPlural: "ഇലക്ട്രീഷ്യന്മാർ",
    schemaType: "Electrician",
    serviceType: "Electrical Installation and Repair",
    overview:
      "Find local electricians for residential wiring, switchboard upgrades, inverter and battery setup, fault troubleshooting, and emergency power repairs.",
    commonTasks: [
      "House wiring and rewiring",
      "Inverter and battery installation",
      "MCB, DB, and switchboard repairs",
      "Fan, light, and appliance points",
    ],
  },
  {
    category: "plumber",
    slug: "plumbers",
    singularEn: "Plumber",
    pluralEn: "Plumbers",
    mlName: "പ്ലംബർ",
    mlPlural: "പ്ലംബർമാർ",
    schemaType: "Plumber",
    serviceType: "Plumbing and Sanitary Fitting",
    overview:
      "Connect directly with local plumbers for pipe leak repairs, water tank and motor installation, bathroom sanitary fittings, and drainage clearing.",
    commonTasks: [
      "Pipe leak and tap repair",
      "Water tank and pump installation",
      "Bathroom and sanitary fittings",
      "Drainage and blockage clearing",
    ],
  },
  {
    category: "carpenter",
    slug: "carpenters",
    singularEn: "Carpenter",
    pluralEn: "Carpenters",
    mlName: "കാർപെന്റർ",
    mlPlural: "കാർപെന്റർമാർ",
    schemaType: "HomeAndConstructionBusiness",
    serviceType: "Carpentry and Woodwork",
    overview:
      "Reach local carpenters for door and window fitting, modular kitchen cabinets, custom furniture repairs, and residential woodwork.",
    commonTasks: [
      "Door, lock, and window fitting",
      "Cupboard and wardrobe work",
      "Furniture repair and restoration",
      "Modular kitchen woodwork",
    ],
  },
  {
    category: "painter",
    slug: "painters",
    singularEn: "Painter",
    pluralEn: "Painters",
    mlName: "പെയിന്റർ",
    mlPlural: "പെയിന്റർമാർ",
    schemaType: "HousePainter",
    serviceType: "Interior and Exterior Painting",
    overview:
      "Contact experienced local painters for interior wall painting, exterior weatherproofing, putty finishing, and wood polish work.",
    commonTasks: [
      "Interior and exterior wall painting",
      "Wall putty and primer finishing",
      "Waterproof exterior coating",
      "Wood and metal enamel painting",
    ],
  },
  {
    category: "technician",
    slug: "technicians",
    singularEn: "Technician",
    pluralEn: "Technicians",
    mlName: "ടെക്നീഷ്യൻ",
    mlPlural: "ടെക്നീഷ്യന്മാർ",
    schemaType: "HomeAndConstructionBusiness",
    serviceType: "Home Appliance and Equipment Servicing",
    overview:
      "Call local technicians for AC servicing, washing machine and refrigerator troubleshooting, and home appliance installations.",
    commonTasks: [
      "AC servicing and installation",
      "Refrigerator and washing machine repair",
      "Water purifier installation",
      "General appliance maintenance",
    ],
  },
  {
    category: "cleaner",
    slug: "cleaners",
    singularEn: "Cleaner",
    pluralEn: "Cleaners",
    mlName: "ക്ലീനർ",
    mlPlural: "ക്ലീനിംഗ് തൊഴിലാളികൾ",
    schemaType: "HomeAndConstructionBusiness",
    serviceType: "Home and Commercial Cleaning",
    overview:
      "Hire local cleaning specialists for deep home cleaning, water tank cleaning, post-construction cleanup, and office upkeep.",
    commonTasks: [
      "Deep house and kitchen cleaning",
      "Water tank cleaning and sanitization",
      "Post-renovation cleanup",
      "Office and shop cleaning",
    ],
  },
  {
    category: "mason",
    slug: "masons",
    singularEn: "Mason",
    pluralEn: "Masons",
    mlName: "മേസൺ",
    mlPlural: "മേസൺമാർ",
    schemaType: "HomeAndConstructionBusiness",
    serviceType: "Masonry and Civil Repair",
    overview:
      "Connect with local masons for brickwork, plastering, tile laying, compound wall repairs, and small residential renovations.",
    commonTasks: [
      "Brickwork and plastering",
      "Tile and granite laying",
      "Compound wall and boundary repair",
      "Waterproofing and concrete patching",
    ],
  },
  {
    category: "welder",
    slug: "welders",
    singularEn: "Welder",
    pluralEn: "Welders",
    mlName: "വെൽഡർ",
    mlPlural: "വെൽഡർമാർ",
    schemaType: "HomeAndConstructionBusiness",
    serviceType: "Welding and Metal Fabrication",
    overview:
      "Find local welders and fabricators for steel gates, window grills, roofing trusses, stair railings, and on-site metal repairs.",
    commonTasks: [
      "Gate and grill fabrication",
      "Roofing truss and shed work",
      "Staircase handrail welding",
      "On-site hinge and frame repair",
    ],
  },
];

export const TOWN_CATALOG: TownSeoConfig[] = [
  {
    slug: "koothattukulam",
    name: "Koothattukulam",
    mlName: "കൂത്താട്ടുകുളം",
    district: "Ernakulam",
    state: "Kerala",
    areaContext:
      "Koothattukulam municipality and surrounding panchayats including Palakuzha, Elanji, and Thirumarady in Ernakulam district.",
    nearbySlugs: ["piravom", "muvattupuzha", "thodupuzha", "kolenchery"],
  },
  {
    slug: "piravom",
    name: "Piravom",
    mlName: "പിറവം",
    district: "Ernakulam",
    state: "Kerala",
    areaContext:
      "Piravom municipality and nearby residential wards in Ernakulam district.",
    nearbySlugs: ["koothattukulam", "kolenchery", "muvattupuzha"],
  },
  {
    slug: "muvattupuzha",
    name: "Muvattupuzha",
    mlName: "മൂവാറ്റുപുഴ",
    district: "Ernakulam",
    state: "Kerala",
    areaContext:
      "Muvattupuzha town and surrounding junctions across eastern Ernakulam district.",
    nearbySlugs: ["koothattukulam", "piravom", "perumbavoor", "kolenchery", "thodupuzha"],
  },
  {
    slug: "thodupuzha",
    name: "Thodupuzha",
    mlName: "തൊടുപുഴ",
    district: "Idukki",
    state: "Kerala",
    areaContext:
      "Thodupuzha municipality and nearby residential neighborhoods in Idukki district.",
    nearbySlugs: ["koothattukulam", "muvattupuzha"],
  },
  {
    slug: "perumbavoor",
    name: "Perumbavoor",
    mlName: "പെരുമ്പാവൂർ",
    district: "Ernakulam",
    state: "Kerala",
    areaContext:
      "Perumbavoor municipality and neighboring areas in Ernakulam district.",
    nearbySlugs: ["muvattupuzha", "kolenchery"],
  },
  {
    slug: "kolenchery",
    name: "Kolenchery",
    mlName: "കോലഞ്ചേരി",
    district: "Ernakulam",
    state: "Kerala",
    areaContext:
      "Kolenchery town and nearby localities in Ernakulam district.",
    nearbySlugs: ["piravom", "muvattupuzha", "koothattukulam", "perumbavoor"],
  },
];

export function slugifyLocation(location: string): string {
  return location
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getTradeBySlug(slug: string): TradeSeoConfig | undefined {
  return TRADE_CATALOG.find((t) => t.slug === slug.toLowerCase());
}

export function getTradeByCategory(category: string): TradeSeoConfig | undefined {
  return TRADE_CATALOG.find((t) => t.category === category.toLowerCase());
}

export function getTownBySlug(slug: string): TownSeoConfig | undefined {
  return TOWN_CATALOG.find((t) => t.slug === slug.toLowerCase());
}

function formatLocationDisplayName(rawLocation: string): string {
  return rawLocation.trim() || "Local Area";
}

/**
 * Return only (trade, location) combinations backed by at least
 * MIN_WORKERS_FOR_LANDING_PAGE active, non-test workers.
 */
export function getQualifyingTradeLocationPairs(
  workers: Worker[],
  minWorkers = MIN_WORKERS_FOR_LANDING_PAGE
): QualifyingTradeLocation[] {
  const groups = new Map<string, { category: WorkerCategory; locationName: string; workers: Worker[] }>();

  for (const worker of workers) {
    if (!worker.location?.trim()) continue;
    const trade = getTradeByCategory(worker.category);
    if (!trade) continue;

    const locSlug = slugifyLocation(worker.location);
    if (!locSlug) continue;

    const key = `${trade.slug}::${locSlug}`;
    const existing = groups.get(key);
    if (existing) {
      existing.workers.push(worker);
    } else {
      groups.set(key, {
        category: trade.category,
        locationName: formatLocationDisplayName(worker.location),
        workers: [worker],
      });
    }
  }

  const results: QualifyingTradeLocation[] = [];

  for (const [key, group] of groups.entries()) {
    if (group.workers.length < minWorkers) continue;
    const [tradeSlug, locationSlug] = key.split("::");
    const trade = getTradeBySlug(tradeSlug);
    if (!trade) continue;

    const town = getTownBySlug(locationSlug);
    results.push({
      trade,
      locationSlug,
      locationName: town?.name ?? group.locationName,
      locationMlName: town?.mlName ?? group.locationName,
      district: town?.district ?? "Kerala",
      state: town?.state ?? "Kerala",
      areaContext:
        town?.areaContext ??
        `${group.locationName} and nearby residential neighborhoods in Kerala.`,
      nearbySlugs: town?.nearbySlugs ?? [],
      workers: group.workers,
    });
  }

  return results.sort((a, b) => b.workers.length - a.workers.length);
}

// ─── JSON-LD Structured Data Builders (Strict Real-Data Policy) ───────────

export function buildOrganizationJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "WorkerHub",
    url: siteUrl,
    logo: `${siteUrl}/icon.svg`,
    email: SUPPORT_EMAIL,
    areaServed: {
      "@type": "State",
      name: "Kerala",
      containedInPlace: {
        "@type": "Country",
        name: "India",
      },
    },
  };
}

export function buildWebSiteJsonLd(siteUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "WorkerHub",
    url: siteUrl,
    inLanguage: ["en", "ml"],
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${siteUrl}/workers?search={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * Build schema.org JSON-LD for an individual worker profile.
 * Never fabricates street addresses, ratings, or reviews.
 */
export function buildWorkerJsonLd(worker: Worker, siteUrl: string) {
  const trade = getTradeByCategory(worker.category);
  const profileUrl = `${siteUrl}/workers/${worker.id}`;
  const locationName = worker.location?.trim();

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": trade?.schemaType ?? "HomeAndConstructionBusiness",
    name: worker.name,
    url: profileUrl,
    description:
      worker.bio?.trim() ||
      `${worker.profession || trade?.singularEn || "Local trade professional"} serving ${locationName || "Kerala"}.`,
    knowsLanguage: ["en", "ml"],
  };

  if (worker.phone?.trim()) {
    jsonLd.telephone = worker.phone.trim();
  }

  if (worker.image?.trim()) {
    jsonLd.image = worker.image.startsWith("http")
      ? worker.image
      : `${siteUrl}${worker.image.startsWith("/") ? "" : "/"}${worker.image}`;
  }

  if (locationName) {
    const town = getTownBySlug(slugifyLocation(locationName));
    jsonLd.areaServed = {
      "@type": "City",
      name: town?.name ?? locationName,
      containedInPlace: {
        "@type": "State",
        name: town?.state ?? "Kerala",
      },
    };
  }

  if (worker.services && worker.services.length > 0) {
    jsonLd.hasOfferCatalog = {
      "@type": "OfferCatalog",
      name: `${worker.profession || trade?.singularEn || "Trade"} Services`,
      itemListElement: worker.services.map((serviceName) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: serviceName,
        },
      })),
    };
  }

  // Only emit aggregateRating when real rating AND real reviews exist
  if (worker.rating > 0 && worker.reviewCount > 0) {
    jsonLd.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(worker.rating.toFixed(1)),
      reviewCount: worker.reviewCount,
      bestRating: 5,
      worstRating: 1,
    };
  }

  return jsonLd;
}

export function buildLandingPageJsonLd(
  qualifying: QualifyingTradeLocation,
  siteUrl: string
) {
  const pageUrl = `${siteUrl}/services/${qualifying.trade.slug}/${qualifying.locationSlug}`;

  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${qualifying.trade.pluralEn} in ${qualifying.locationName}`,
    url: pageUrl,
    inLanguage: ["en", "ml"],
    description: qualifying.trade.overview,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: qualifying.workers.length,
      itemListElement: qualifying.workers.map((worker, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${siteUrl}/workers/${worker.id}`,
        name: `${worker.name} - ${worker.profession || qualifying.trade.singularEn}`,
      })),
    },
  };
}

/** Serialize JSON-LD safely for inline <script> tags by escaping `<`. */
export function safeJsonLdStringify(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
