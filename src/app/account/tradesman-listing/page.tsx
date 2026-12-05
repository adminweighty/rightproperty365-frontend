import type { Metadata } from "next";
import { TradesmanListing } from "@/components/account/tradesman-listing";
import { ApiBoundary } from "@/components/api-boundary";
import { Container } from "@/components/ui/container";
import { ErrorState } from "@/components/ui/error-state";
import { load } from "@/lib/api/server/load";
import { getAllCountries, getCatalogue } from "@/lib/api/server/reference";
import { getServiceCatalogue } from "@/lib/api/server/tradesmen";

export const metadata: Metadata = { title: "List my services", robots: { index: false, follow: false } };

/**
 * What the form chooses from is public reference data, read on the server
 * and cached: the service categories with their services, the countries and
 * the cities. The person's own listing is read in the browser with their
 * session.
 */
async function Form() {
  const loaded = await load(async () => {
    const [categories, catalogue, countries] = await Promise.all([getServiceCatalogue(), getCatalogue(), getAllCountries()]);
    return {
      categories,
      countries: countries.map(({ code, name }) => ({ code, name })),
      cities: catalogue.sets.cities.flatMap(({ code, label, market_code }) => (market_code ? [{ code, label, country: market_code }] : [])),
    };
  });
  if (!loaded.ok) return <ErrorState title="We could not load the services." retryHref="/account/tradesman-listing" />;
  return <TradesmanListing data={loaded.data} />;
}

export default function TradesmanListingPage() {
  return (
    <Container className="max-w-3xl py-10 md:py-14">
      <ApiBoundary fallback={<div aria-busy="true" aria-label="Loading" className="h-96 rounded-lg bg-sunken" />}>
        <Form />
      </ApiBoundary>
    </Container>
  );
}
