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

const title = "Packages and prices";
const description =
  "What agencies pay on RightProperty365: the packages, how many listings each lets you have live at once, and what each includes. Searching and enquiring are always free.";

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
          to ask what applies to your agency.
        </EmptyState>
      </div>
    );
  }
  return (
    <div className="mt-10">
      <PricingPackages packages={packages} founding={founding} />
      <FoundingNote founding={founding} />
      <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted">{note}</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/account/subscription">Choose a package</ButtonLink>
        <ButtonLink href="/register" variant="secondary">
          Create an account
        </ButtonLink>
      </div>
    </div>
  );
}

/** `/pricing`: the pricing packages, the same in every country (API 0.63.0). */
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
            { name: "Packages and prices", path: "/pricing" },
          ]),
        }}
      />
      <div className="enter-rise">
        <div className="rule-brand w-12" aria-hidden="true" />
        <h1 className="mt-4 text-3xl md:text-5xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-lg text-muted">
          A package sets how many of an agency&apos;s listings can be live at once, and what comes with them. Each is paid
          for every three months. Searching and sending enquiries are always free.
        </p>
      </div>
      <ApiBoundary fallback={<div aria-busy="true" aria-label="Loading the packages" className="mt-10 h-96 rounded-lg bg-sunken" />}>
        <Packages />
      </ApiBoundary>
    </Container>
  );
}
