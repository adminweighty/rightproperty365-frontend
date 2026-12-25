import type { Metadata } from "next";
import { Suspense } from "react";
import { DeletionRequests } from "@/components/admin/deletion-requests";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Deletion requests", robots: { index: false, follow: false } };

// Read in the browser with the administrator's session.
export default function DeletionRequestsPage() {
  return (
    <Container className="max-w-5xl py-10 md:py-14">
      <Suspense fallback={<div className="h-64 rounded-lg bg-sunken" aria-busy="true" />}>
        <DeletionRequests />
      </Suspense>
    </Container>
  );
}
