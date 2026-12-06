import type { Metadata } from "next";
import { Suspense } from "react";
import { AssistedAccounts } from "@/components/admin/assisted-listings";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Upload a listing for an account", robots: { index: false, follow: false } };

/** The accounts are read in the browser with the administrator's session. */
export default function AssistedListingsPage() {
  return (
    <Container className="max-w-4xl py-10 md:py-14">
      <Suspense fallback={<div className="h-64 rounded-lg bg-sunken" aria-busy="true" />}>
        <AssistedAccounts />
      </Suspense>
    </Container>
  );
}
