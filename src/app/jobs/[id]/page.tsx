import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobDetailClient } from "@/features/jobs/components/job-detail-client";
import { getJobPostById, getJobReplies } from "@/lib/jobs-api";
import type { JobReply } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await getJobPostById(id);
  if (!post) {
    return { title: "Job Post Not Found", robots: { index: false, follow: false } };
  }
  return {
    title: `${post.title} - ${post.location}`,
    description: post.description.slice(0, 155),
    alternates: { canonical: `/jobs/${post.id}` },
  };
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const post = await getJobPostById(id);
  if (!post) {
    notFound();
  }

  let replies: JobReply[] = [];
  try {
    replies = await getJobReplies(post.id);
  } catch {
    replies = [];
  }

  return <JobDetailClient initialPost={post} initialReplies={replies} />;
}
