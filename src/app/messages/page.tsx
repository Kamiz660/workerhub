import type { Metadata } from "next";
import { MessagesClient } from "@/features/messages/components/messages-client";

export const metadata: Metadata = {
  title: "Messages",
  description: "Direct messages between customers and service providers on WorkerHub.",
  robots: { index: false, follow: false },
};

export default function MessagesPage() {
  return <MessagesClient />;
}
