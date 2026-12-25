import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssistedListingScreen } from "@/components/admin/assisted-listings";
import { ListingManager } from "@/components/agent/listing-manager";
import { Container } from "@/components/ui/container";
import { load } from "@/lib/api/server/load";
import { getCatalogue } from "@/lib/api/server/reference";
import { toLabels } from "@/lib/api/types";

type Props = PageProps<"/admin/assisted-listings/[userId]">;

export const metadata: Metadata = { title: "Listings of an account", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** The account's listings, read in the browser with the administrator's session (API 0.69.0). */
async function Listings({ params }: Pick<Props, "params">) {
  const { userId } = await params;
  if (!UUID.test(userId)) notFound();
  const loaded = await load(getCatalogue);
  return (
    <AssistedListingScreen accountId={userId}>
      <ListingManager periods={loaded.ok ? toLabels(loaded.data.sets.price_periods) : {}} />
    </AssistedListingScreen>
  );
}

export default function AssistedAccountListingsPage({ params }: Props) {
  return (
    <Container className="max-w-4xl py-10 md:py-14">
      <Suspense fallback={<div className="h-64 rounded-lg bg-sunken" aria-busy="true" />}>
        <Listings params={params} />
      </Suspense>
    </Container>
  );
}
