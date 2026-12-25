import type { Metadata } from "next";
import { Suspense } from "react";
import { UnansweredRequests } from "@/components/admin/unanswered-requests";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Requests nobody has answered", robots: { index: false, follow: false } };

// Read in the browser with the administrator's session; nothing is rendered on the server.
export default function UnansweredRequestsPage() {
  return (
    <Container className="max-w-5xl py-10 md:py-14">
      <Suspense fallback={<div className="h-64 rounded-lg bg-sunken" aria-busy="true" />}>
        <UnansweredRequests />
      </Suspense>
    </Container>
  );
}
