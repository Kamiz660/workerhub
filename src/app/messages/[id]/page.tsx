import type { Metadata } from "next";
import { MessagesClient } from "@/features/messages/components/messages-client";

export const metadata: Metadata = {
  title: "Conversation",
  description: "Direct message thread on WorkerHub.",
  robots: { index: false, follow: false },
};

export default async function MessageThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MessagesClient activeConversationId={id} />;
}
