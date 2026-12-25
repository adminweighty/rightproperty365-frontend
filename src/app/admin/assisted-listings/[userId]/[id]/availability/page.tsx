import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssistedListingScreen } from "@/components/admin/assisted-listings";
import { AvailabilityEditor } from "@/components/agent/availability-editor";
import { Container } from "@/components/ui/container";

type Props = PageProps<"/admin/assisted-listings/[userId]/[id]/availability">;

export const metadata: Metadata = { title: "Availability of an account's listing", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function Editor({ params }: Pick<Props, "params">) {
  const { userId, id } = await params;
  if (!UUID.test(userId) || !UUID.test(id)) notFound();
  return (
    <AssistedListingScreen accountId={userId}>
      <AvailabilityEditor listingId={id} />
    </AssistedListingScreen>
  );
}

export default function AssistedAvailabilityPage({ params }: Props) {
  return (
    <Container className="max-w-4xl py-10 md:py-14">
      <Suspense fallback={<div className="h-96 rounded-lg bg-sunken" aria-busy="true" />}>
        <Editor params={params} />
      </Suspense>
    </Container>
  );
}
