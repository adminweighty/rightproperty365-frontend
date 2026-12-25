import type { Metadata } from "next";
import { DeletionLookupForm } from "@/components/account/deletion-lookup";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Account deletion status", robots: { index: false, follow: false } };

/** Public: the status of an account deletion request, by its reference (API 0.73.0). */
export default function AccountDeletionPage() {
  return (
    <Container className="max-w-2xl py-12 md:py-16">
      <h1 className="text-4xl">Account deletion status</h1>
      <p className="mt-3 leading-relaxed text-muted">
        When you delete your account, or ask us to delete it, we email you a reference. Type it here to see where the request
        stands. You do not need to sign in.
      </p>
      <DeletionLookupForm />
    </Container>
  );
}
