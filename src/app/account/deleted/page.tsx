import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { normaliseDeletionReference } from "@/lib/deletion-requests";

type Props = PageProps<"/account/deleted">;

export const metadata: Metadata = { title: "Account deleted", robots: { index: false, follow: false } };

/** The reference of the deletion, when the address carries one. */
async function Reference({ searchParams }: Pick<Props, "searchParams">) {
  const raw = (await searchParams).reference;
  const reference = typeof raw === "string" ? normaliseDeletionReference(raw) : undefined;
  if (!reference) return null;
  return (
    <p className="mt-4 rounded-lg border border-line bg-surface p-4 leading-relaxed text-ink">
      Your reference is <span className="font-mono font-semibold">{reference}</span>. Keep it: it is the record of this
      deletion and shows{" "}
      <Link href={`/account-deletion/${reference}`} className="font-medium text-primary-ink underline underline-offset-2">
        what we keep and why
      </Link>
      .
    </p>
  );
}

/** Where a person lands after deleting their account. They are signed out; the reference is the record (API 0.73.0). */
export default function AccountDeletedPage({ searchParams }: Props) {
  return (
    <Container className="max-w-2xl py-16 md:py-24">
      <h1 className="text-4xl">Your account has been deleted</h1>
      <p className="mt-4 leading-relaxed text-muted">
        You are signed out everywhere and the account can no longer be used. Your name and email address were removed from it.
        We have sent a last email to your address to confirm this.
      </p>
      <Suspense fallback={null}>
        <Reference searchParams={searchParams} />
      </Suspense>
      <p className="mt-3 leading-relaxed text-muted">
        Signed agreements, leases and the requests you sent stay with the people you sent them to. You are welcome to register
        again at any time.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/">Go to the home page</ButtonLink>
        <ButtonLink href="/listings" variant="secondary">
          Find a property
        </ButtonLink>
      </div>
    </Container>
  );
}
