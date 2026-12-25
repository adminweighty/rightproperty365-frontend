import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountTwoStep } from "@/components/admin/admin-security";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Two-step sign-in", robots: { index: false, follow: false } };

/** Two-step sign-in with an authenticator app for every account (API 0.79.0, FR-001). */
export default function AccountTwoStepPage() {
  return (
    <Container className="max-w-3xl py-10 md:py-14">
      <Suspense fallback={<div className="h-64 rounded-lg bg-sunken" aria-busy="true" />}>
        <AccountTwoStep />
      </Suspense>
    </Container>
  );
}
