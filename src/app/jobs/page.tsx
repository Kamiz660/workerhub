import type { Metadata } from "next";
import { JobsBoardClient } from "@/features/jobs/components/jobs-board-client";
import { getJobPosts } from "@/lib/jobs-api";
import type { JobPost } from "@/lib/types";

export const revalidate = 30;

export const metadata: Metadata = {
  title: "Local Job Board - Post Jobs & Get Direct Replies",
  description:
    "Post local repair or service jobs and receive direct replies from local service providers on WorkerHub.",
  alternates: {
    canonical: "/jobs",
  },
};

export default async function JobsPage() {
  let initialPosts: JobPost[] = [];
  try {
    initialPosts = await getJobPosts({ status: "open" });
  } catch {
    initialPosts = [];
  }

  return <JobsBoardClient initialPosts={initialPosts} />;
}
