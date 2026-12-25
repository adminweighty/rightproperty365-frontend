import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ApiBoundary } from "@/components/api-boundary";
import { GetForm } from "@/components/listings/get-form";
import { ListingGrid } from "@/components/listings/listing-card";
import { JsonLd } from "@/components/seo/json-ld";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ErrorState } from "@/components/ui/error-state";
import { Field } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { searchListings } from "@/lib/api/server/listings";
import { load } from "@/lib/api/server/load";
import { getAllCountries, getCatalogue } from "@/lib/api/server/reference";
import { toLabels } from "@/lib/api/types";
import { countryInSentence } from "@/lib/countries";
import { joinPlaces } from "@/lib/places";
import { LISTINGS_PAGE_SIZE, absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { RENTALS_LABEL, RENTALS_PATH, VENUES_PATH } from "@/lib/tradesmen";

type Props = PageProps<"/venues">;

// The content reads the address and the API with no <Suspense> around it
// (ApiBoundary), so the server renders the whole page before it answers and
// the list is in the HTML, visible without JavaScript.
export const instant = false;

const description =
  "Hire a venue by the hour: halls, conference rooms, showrooms and event spaces from verified owners and agents. See the hourly rate and book the time you need.";

type RawParams = Awaited<Props["searchParams"]>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || undefined;

type VenueFilters = { property_type?: string; country?: string; region?: string; city?: string };

/** /venues with the given filters, always in the same order, empty values left out. */
function venuesPath(filters: VenueFilters = {}, page = 1): string {
  const query = new URLSearchParams();
  for (const key of ["property_type", "country", "region", "city"] as const) {
    const value = filters[key];
    if (value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `${VENUES_PATH}?${text}` : VENUES_PATH;
}

/**
 * Venues (API 0.68.0): the listings whose property type is hired by the hour.
 * They are their own section, never mixed into Rentals & Short-Lets. The
 * venue types are the reference data's hourly property types; a code the
 * reference data does not know is dropped rather than sent.
 */
async function readVenues(params: RawParams = {}) {
  const [catalogue, everyCountry] = await Promise.all([getCatalogue(), getAllCountries()]);
  const { sets } = catalogue;
  const types = sets.property_types.filter((type) => type.hourly_bookable);
  const type = types.find(({ code }) => code === first(params.property_type));
  const country = everyCountry.find(({ code }) => code === first(params.country)?.toUpperCase());
  const city = sets.cities.find(({ code }) => code === first(params.city));
  const region = sets.regions.find(({ code }) => code === first(params.region));
  const filters: VenueFilters = { property_type: type?.code, country: country?.code, region: region?.code, city: city?.code };
  const wanted = first(params.page);
  const page = wanted && /^[0-9]{1,4}$/.test(wanted) ? Math.max(1, Number(wanted)) : 1;
  const narrower = city?.label ?? region?.label;
  const place = narrower ? joinPlaces([narrower, country?.name]) : country && countryInSentence(country.code, country.name);
  const what = type?.label ?? "Venues";
  return {
    periods: toLabels(sets.price_periods),
    types,
    filters,
    filtered: Object.values(filters).some((value) => value !== undefined),
    page,
    heading: place ? `${what} in ${place}` : what,
    // The filter offers the countries that have listings; a country named in the address is offered too.
    countries: [...catalogue.countries, ...(country && !catalogue.countries.some(({ code }) => code === country.code) ? [country] : [])].map(({ code, name }) => ({ code, name })),
    cities: sets.cities,
    result: await searchListings({ rental: "venue", ...filters, page, page_size: LISTINGS_PAGE_SIZE }),
  };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const loaded = await load(async () => readVenues(await searchParams));
  if (!loaded.ok) return { title: "Venues", description, robots: { index: false, follow: true } };
  const { heading, filtered, page, result } = loaded.data;
  const empty = result.status !== "ok" || result.page.items.length === 0;
  // A filtered list, a later page or an empty one is not indexed (docs/seo.md).
  if (filtered || page > 1 || empty) return { title: heading, description, robots: { index: false, follow: true } };
  return {
    title: heading,
    description,
    alternates: { canonical: VENUES_PATH },
    openGraph: { type: "website", title: heading, description, url: VENUES_PATH, images: ["/opengraph-image"] },
  };
}

async function Venues({ searchParams }: Pick<Props, "searchParams">) {
  const loaded = await load(async () => readVenues(await searchParams));
  if (!loaded.ok) return <ErrorState title="We could not load the venues." retryHref={VENUES_PATH} />;

  const { periods, types, filters, filtered, page, heading, countries, cities, result } = loaded.data;
  const found = result.status === "ok" ? result.page : undefined;

  return (
    <>
      {!filtered && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            url: absoluteUrl(VENUES_PATH),
            name: "Venues",
            description,
            breadcrumb: breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Venues", path: VENUES_PATH },
            ]),
          }}
        />
      )}
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
          <li>
            <Link href="/" className="hover:text-ink hover:underline">
              Home
            </Link>
          </li>
          <ChevronRight className="size-4" aria-hidden="true" />
          <li aria-current="page" className="text-ink">
            Venues
          </li>
        </ol>
      </nav>

      <div className="enter-rise">
        <h1 className="mt-6 text-3xl md:text-4xl">{heading}</h1>
        <p className="mt-3 max-w-2xl text-muted">
          Spaces you hire by the hour: halls, meeting and conference rooms, showrooms and event spaces. Each shows its
          hourly rate and the times it can be booked. Looking for somewhere to live or stay? See{" "}
          <Link href={RENTALS_PATH} className="font-medium text-primary-ink underline underline-offset-2 hover:no-underline">
            {RENTALS_LABEL}
          </Link>
          .
        </p>
      </div>
      {found && (
        <p className="mt-2 text-sm text-muted" role="status">
          {found.total === 1 ? "1 venue" : `${found.total} venues`}
          {found.total_pages > 1 && ` · page ${found.page} of ${found.total_pages}`}
        </p>
      )}

      {/* A plain GET form: it works without JavaScript and the filtered list has its own address. */}
      <GetForm
        action={VENUES_PATH}
        role="search"
        aria-label="Find a venue"
        className="mt-6 grid gap-4 rounded-xl border border-line bg-surface p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] lg:items-end"
      >
        <Field id="venues-type" label="Venue type">
          <SearchableSelect
            id="venues-type"
            name="property_type"
            defaultValue={filters.property_type ?? ""}
            options={[{ value: "", label: "Any venue" }, ...types.map((type) => ({ value: type.code, label: type.label }))]}
          />
        </Field>
        <Field id="venues-country" label="Country">
          <SearchableSelect
            id="venues-country"
            name="country"
            defaultValue={filters.country ?? ""}
            options={[{ value: "", label: "Any country" }, ...countries.map((country) => ({ value: country.code, label: country.name }))]}
          />
        </Field>
        <Field id="venues-city" label="City or town">
          <SearchableSelect
            id="venues-city"
            name="city"
            defaultValue={filters.city ?? ""}
            options={[
              { value: "", label: "Any city or town" },
              // Under their country, so two towns of one name are told apart.
              ...countries
                .map((country) => ({
                  label: country.name,
                  options: cities.filter((city) => city.market_code === country.code).map((city) => ({ value: city.code, label: city.label })),
                }))
                .filter((group) => group.options.length > 0),
            ]}
          />
        </Field>
        <div className="flex gap-3">
          <Button type="submit">Search</Button>
          {filtered && (
            <ButtonLink href={VENUES_PATH} variant="secondary">
              Clear
            </ButtonLink>
          )}
        </div>
      </GetForm>

      {!found ? (
        <div className="mt-8 rounded-lg border border-dashed border-line-strong p-10 text-center">
          <h2 className="text-2xl">That search could not be run</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">
            {result.status === "invalid" && result.fields.city
              ? "That city or town is not in the country you chose. Choose them again."
              : "One of the filters is not available any more. Clear the filters and search again."}
          </p>
          <ButtonLink href={VENUES_PATH} variant="secondary" className="mt-6">
            Clear filters
          </ButtonLink>
        </div>
      ) : found.items.length === 0 ? (
        <div className="mt-8 rounded-lg border border-dashed border-line-strong p-10 text-center">
          <h2 className="text-2xl">
            {found.total > 0 ? `There is no page ${page} of these venues` : filtered ? "No venues match that search" : "No venues are listed yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-muted">
            {found.total > 0
              ? `This search has ${found.total === 1 ? "1 venue" : `${found.total} venues`}.`
              : filtered
                ? "Try another venue type or a wider area, or clear the filters to see every venue."
                : "Venues appear here as soon as they are published."}
          </p>
          {(filtered || found.total > 0) && (
            <ButtonLink href={found.total > 0 ? venuesPath(filters) : VENUES_PATH} variant="secondary" className="mt-6">
              {found.total > 0 ? "Go to page 1" : "Clear filters"}
            </ButtonLink>
          )}
        </div>
      ) : (
        <>
          <div className="mt-8">
            <ListingGrid listings={found.items} periods={periods} placement="search" rankOffset={(found.page - 1) * found.page_size} />
          </div>
          <Pagination page={found.page} totalPages={found.total_pages} hrefFor={(value) => venuesPath(filters, value)} label="Venues" className="mt-10" />
        </>
      )}
    </>
  );
}

export default function VenuesPage({ searchParams }: Props) {
  return (
    <Container className="py-10 md:py-14">
      <ApiBoundary fallback={<div aria-busy="true" aria-label="Loading venues" className="h-96 rounded-lg bg-sunken" />}>
        <Venues searchParams={searchParams} />
      </ApiBoundary>
    </Container>
  );
}
