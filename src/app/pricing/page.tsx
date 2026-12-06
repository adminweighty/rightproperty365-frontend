import type { Metadata } from "next";
import { ApiBoundary } from "@/components/api-boundary";
import { FoundingNote, PricingPackages } from "@/components/packages/pricing-packages";
import { EmptyState } from "@/components/portal/portal-ui";
import { JsonLd } from "@/components/seo/json-ld";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ErrorState } from "@/components/ui/error-state";
import { load } from "@/lib/api/server/load";
import { getPricing } from "@/lib/api/server/pricing";
import { legal } from "@/lib/legal";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";

const title = "Fees and prices";
const description =
  "What it costs to advertise on RightProperty365: listing fees per property for agents and owners, directory profiles, checks and add-ons. All in US dollars. Searching and enquiring are free.";

export async function generateMetadata(): Promise<Metadata> {
  const loaded = await load(getPricing);
  // Nothing to show, or the API is not there: not worth a search result (docs/seo.md).
  if (!loaded.ok || loaded.data.packages.length === 0) return { title, description, robots: { index: false, follow: true } };
  return {
    title,
    description,
    alternates: { canonical: "/pricing" },
    openGraph: { type: "website", title, description, url: "/pricing", images: ["/opengraph-image"] },
  };
}

/** The packages on offer, as the API gives them. */
async function Packages() {
  const loaded = await load(getPricing);
  if (!loaded.ok) return <ErrorState title="We could not load the packages." retryHref="/pricing" className="mt-10" />;
  const { packages, founding, payment_note: note } = loaded.data;
  if (packages.length === 0) {
    return (
      <div className="mt-10">
        <EmptyState title="No packages are published yet">
          Write to{" "}
          <a href={`mailto:${legal.emails.support}`} className="font-medium text-primary-ink hover:underline">
            {legal.emails.support}
          </a>{" "}
          to ask what applies to you.
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="mt-10">
      <PricingPackages packages={packages} founding={founding} />
      <FoundingNote founding={founding} />
      <section aria-labelledby="fees-terms-title" className="mt-12 max-w-3xl">
        <h2 id="fees-terms-title" className="text-2xl md:text-3xl">
          How paying works
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-muted">
          <li>All fees are in US dollars and paid in advance. Prices exclude VAT where it applies.</li>
          <li>You ask for what you need and we send an invoice. It starts once our team has confirmed your payment; nothing is charged automatically.</li>
          <li>Listings stay live for the period paid. Registration renews on a rolling 1, 2 or 3-month basis: 5% off for 2 months paid in advance, 10% off for 3.</li>
          <li>Fees for a period already started are not refundable. Unused due-diligence checks are refundable within 30 days.</li>
          <li>Professional and business accounts go live only after document verification.</li>
          <li>RightProperty365 is an introducer and administrator only. It never collects rent, deposits or purchase money, and is not party to any sale or lease.</li>
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-muted">{note}</p>
      </section>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/account/subscription">Choose what you need</ButtonLink>
        <ButtonLink href="/register" variant="secondary">
          Create an account
        </ButtonLink>
      </div>
    </div>
  );
}

/** `/pricing`: the fees and pricing schedule, the same in every country (API 0.70.0). */
export default function PricingPage() {
  return (
    <Container className="py-10 md:py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          url: absoluteUrl("/pricing"),
          name: title,
          breadcrumb: breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Fees and prices", path: "/pricing" },
          ]),
        }}
      />
      <div className="enter-rise">
        <div className="rule-brand w-12" aria-hidden="true" />
        <h1 className="mt-4 text-3xl md:text-5xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">
          Listings are charged per property, per month: the more you list, the lower the rate. Directory profiles, checks
          and extra exposure are priced per item. Searching, saving listings and sending enquiries are free.
        </p>
      </div>
      <ApiBoundary fallback={<div aria-busy="true" aria-label="Loading the packages" className="mt-10 h-96 rounded-lg bg-sunken" />}>
        <Packages />
      </ApiBoundary>
    </Container>
  );
}
