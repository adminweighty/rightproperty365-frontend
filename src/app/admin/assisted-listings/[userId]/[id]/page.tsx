import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssistedListingScreen } from "@/components/admin/assisted-listings";
import { ListingEditor } from "@/components/agent/listing-editor";
import { Container } from "@/components/ui/container";
import { ErrorState } from "@/components/ui/error-state";
import { getListingEditorLists } from "@/lib/api/server/listing-editor";
import { load } from "@/lib/api/server/load";
import { listingsHref } from "@/lib/listing-scope";

type Props = PageProps<"/admin/assisted-listings/[userId]/[id]">;

export const metadata: Metadata = { title: "Edit a listing for an account", robots: { index: false, follow: false } };

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function Editor({ params }: Pick<Props, "params">) {
  const { userId, id } = await params;
  if (!UUID.test(userId) || !UUID.test(id)) notFound();
  const loaded = await load(getListingEditorLists);
  if (!loaded.ok) return <ErrorState title="We could not load the listing editor." retryHref={listingsHref(userId, `/${id}`)} />;
  return (
    <AssistedListingScreen accountId={userId}>
      <ListingEditor listingId={id} lists={loaded.data} />
    </AssistedListingScreen>
  );
}

export default function AssistedEditListingPage({ params }: Props) {
  return (
    <Container className="max-w-6xl py-10 md:py-14">
      <Suspense fallback={<div className="h-96 rounded-lg bg-sunken" aria-busy="true" />}>
        <Editor params={params} />
      </Suspense>
    </Container>
  );
}
