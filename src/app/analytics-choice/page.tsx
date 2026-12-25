import type { Metadata } from "next";
import Link from "next/link";
import { AnalyticsChoiceSetting } from "@/components/analytics/analytics-choice";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = {
  title: "Counting my visits",
  description: "Choose whether your visits to listings are counted.",
  robots: { index: false, follow: false },
};

/** The visitor's own analytics choice (API 0.80.0, FR-003 / FR-036). */
export default function AnalyticsChoicePage() {
  return (
    <Container className="max-w-3xl py-10 md:py-14">
      <h1 className="text-4xl">Counting my visits</h1>
      <p className="mt-3 leading-relaxed text-muted">
        We count how often listings are shown, opened and contacted, so that agents and owners can see how their listings are
        doing. The counting is our own: there are no advertising trackers, your name is not attached, and the counter in your
        browser changes every day.{" "}
        <Link href="/analytics-definitions" className="font-medium underline underline-offset-2">
          How we count views
        </Link>
        .
      </p>
      <AnalyticsChoiceSetting />
    </Container>
  );
}
