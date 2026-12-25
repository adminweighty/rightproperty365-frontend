import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DeletionLookup } from "@/components/account/deletion-lookup";
import { BackLink } from "@/components/portal/portal-ui";
import { Container } from "@/components/ui/container";
import { normaliseDeletionReference } from "@/lib/deletion-requests";

type Props = PageProps<"/account-deletion/[reference]">;

export const metadata: Metadata = { title: "Account deletion status", robots: { index: false, follow: false } };

/** Public: read in the browser, so the reference never reaches our server logs as a page render. */
export default async function AccountDeletionStatusPage({ params }: Props) {
  const { reference: raw } = await params;
  const reference = normaliseDeletionReference(decodeURIComponent(raw));
  if (!reference) notFound();
  return (
    <Container className="max-w-2xl py-12 md:py-16">
      <BackLink href="/account-deletion">Look up another reference</BackLink>
      <h1 className="mt-1 text-4xl">Account deletion status</h1>
      <div className="mt-8">
        <DeletionLookup reference={reference} />
      </div>
    </Container>
  );
}
