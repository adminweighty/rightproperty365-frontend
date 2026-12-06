import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssistedListingScreen } from "@/components/admin/assisted-listings";
import { NewListing } from "@/components/agent/new-listing";
import { Container } from "@/components/ui/container";
import { ErrorState } from "@/components/ui/error-state";
import { getListingEditorLists } from "@/lib/api/server/listing-editor";
import { load } from "@/lib/api/server/load";
import { listingsHref } from "@/lib/listing-scope";

type Props = PageProps<"/admin/assisted-listings/[userId]/new">;

export const metadata: Metadata = { title: "Add a listing for an account", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function Form({ params }: Pick<Props, "params">) {
  const { userId } = await params;
  if (!UUID.test(userId)) notFound();
  const loaded = await load(getListingEditorLists);
  if (!loaded.ok) return <ErrorState title="We could not load this form." retryHref={listingsHref(userId, "/new")} />;
  return (
    <AssistedListingScreen accountId={userId}>
      <NewListing countries={loaded.data.countries} />
    </AssistedListingScreen>
  );
}

export default function AssistedNewListingPage({ params }: Props) {
  return (
    <Container className="max-w-3xl py-10 md:py-14">
      <Suspense fallback={<div className="h-96 rounded-lg bg-sunken" aria-busy="true" />}>
        <Form params={params} />
      </Suspense>
    </Container>
  );
}
