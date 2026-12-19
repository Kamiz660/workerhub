import type { Metadata } from "next";
import { AccountClient } from "@/features/account/components/account-client";

export const metadata: Metadata = {
  title: "My Account",
  description:
    "Manage your WorkerHub customer jobs, service provider listing, and credentials.",
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return <AccountClient />;
}
