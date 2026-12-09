import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WorkerProfileClient } from "@/features/workers/components/worker-profile-client";
import { getWorkerByIdServer } from "@/services/workers-server";
import { getReviewsByWorkerId } from "@/services/workers";
import {
  buildBreadcrumbJsonLd,
  buildWorkerJsonLd,
  getSiteUrl,
  getTradeByCategory,
} from "@/lib/seo";

export const revalidate = 3600;

interface WorkerProfilePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: WorkerProfilePageProps): Promise<Metadata> {
  const { id } = await params;
  const worker = await getWorkerByIdServer(id, false);

  if (!worker) {
    return {
      title: "Worker Profile Not Found",
      robots: { index: false, follow: false },
    };
  }

  const trade = getTradeByCategory(worker.category);
  const profession =
    worker.profession?.replace(/^Master\s+/i, "").trim() ||
    trade?.singularEn ||
    "Local Worker";
  const location = worker.location?.trim() || "Kerala";
  const topServices = (worker.services || []).slice(0, 3).join(", ");
  const expPart =
    worker.experience && worker.experience > 0
      ? ` with ${worker.experience}+ years of experience`
      : "";
  const servicesPart = topServices ? ` Services: ${topServices}.` : "";

  const title = `${worker.name} - ${profession} in ${location}`;
  const description = `Contact ${worker.name}, ${profession} in ${location}${expPart}. Direct phone call and WhatsApp with zero commission.${servicesPart}`;

  return {
    title,
    description,
    alternates: {
      canonical: `/workers/${worker.id}`,
    },
    openGraph: {
      title: `${title} | WorkerHub`,
      description,
      type: "profile",
      url: `/workers/${worker.id}`,
    },
  };
}

export default async function WorkerProfilePage({
  params,
}: WorkerProfilePageProps) {
  const { id } = await params;
  const worker = await getWorkerByIdServer(id, false);

  if (!worker) {
    notFound();
  }

  const reviews = await getReviewsByWorkerId(worker.id);
  const siteUrl = getSiteUrl();

  const breadcrumbItems = [
    { name: "Home", url: siteUrl },
    { name: "Workers", url: `${siteUrl}/workers` },
    { name: worker.name, url: `${siteUrl}/workers/${worker.id}` },
  ];

  const workerJsonLd = buildWorkerJsonLd(worker, siteUrl);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(breadcrumbItems);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(workerJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
      <WorkerProfileClient initialWorker={worker} initialReviews={reviews} />
    </>
  );
}
