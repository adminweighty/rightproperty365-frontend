import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ApiBoundary } from "@/components/api-boundary";
import { ProfileGrid } from "@/components/directory/profile-card";
import { GetForm } from "@/components/listings/get-form";
import { Stagger } from "@/components/motion/stagger";
import { JsonLd } from "@/components/seo/json-ld";
import { Button, ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { ErrorState } from "@/components/ui/error-state";
import { Field, Input } from "@/components/ui/field";
import { Pagination } from "@/components/ui/pagination";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { load } from "@/lib/api/server/load";
import { getAllCountries, getCatalogue } from "@/lib/api/server/reference";
import { getServiceCatalogue, getTradesmen } from "@/lib/api/server/tradesmen";
import { cn } from "@/lib/cn";
import { countryInSentence } from "@/lib/countries";
import { joinPlaces } from "@/lib/places";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { TRADESMEN_PATH, readTradesmenFilters, tradesmenHeading, tradesmenPath } from "@/lib/tradesmen";

type Props = PageProps<"/tradesmen">;

// The content reads the address and the API with no <Suspense> around it
// (ApiBoundary), so the server renders the whole page before it answers and
// the list is in the HTML, visible without JavaScript.
export const instant = false;

const description =
  "Find verified tradesmen and property services: builders, plumbers, electricians, security, cleaning, surveyors and more. Send an enquiry without sharing your phone number.";

type RawParams = Awaited<Props["searchParams"]>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) || undefined;

/**
 * The Tradesmen directory (API 0.68.0): everybody who chose to list their
 * services, whatever their role, under the categories and services the
 * administrators manage. Filters that the catalogue or the reference data do
 * not know are dropped rather than sent.
 */
async function readTradesmen(params: RawParams = {}) {
  const [categories, catalogue, everyCountry] = await Promise.all([getServiceCatalogue(), getCatalogue(), getAllCountries()]);
  const read = readTradesmenFilters(
    { category: first(params.category), service: first(params.service), q: first(params.q), country: first(params.country), region: first(params.region) },
    categories,
  );
  const country = everyCountry.find(({ code }) => code === read.country);
  const region = catalogue.sets.regions.find(({ code }) => code === read.region);
  const filters = { ...read, country: country?.code, region: region?.code };
  const wanted = first(params.page);
  const page = wanted && /^[0-9]{1,4}$/.test(wanted) ? Math.max(1, Number(wanted)) : 1;
  const place = region ? joinPlaces([region.label, country?.name]) : country && countryInSentence(country.code, country.name);
  const filtered = Object.values(filters).some((value) => value !== undefined);
  return {
    categories,
    filters,
    filtered,
    page,
    place: place || null,
    countries: everyCountry.map(({ code, name }) => ({ code, name })),
    regions: catalogue.sets.regions,
    result: await getTradesmen(filters, page),
  };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const loaded = await load(async () => readTradesmen(await searchParams));
  if (!loaded.ok) return { title: "Tradesmen", description, robots: { index: false, follow: true } };
  const { filters, filtered, categories, place, page } = loaded.data;
  const title = tradesmenHeading(filters, categories, place);
  // A filtered list or a later page is a subset of the directory: not indexed, no canonical (docs/seo.md).
  if (filtered || page > 1) return { title, description, robots: { index: false, follow: true } };
  return {
    title,
    description,
    alternates: { canonical: TRADESMEN_PATH },
    openGraph: { type: "website", title, description, url: TRADESMEN_PATH, images: ["/opengraph-image"] },
  };
}

const chip = "flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors";

async function Tradesmen({ searchParams }: Pick<Props, "searchParams">) {
  const loaded = await load(async () => readTradesmen(await searchParams));
  if (!loaded.ok) return <ErrorState title="We could not load the tradesmen." retryHref={TRADESMEN_PATH} />;

  const { categories, filters, filtered, page, place, countries, regions, result } = loaded.data;
  const category = categories.find((item) => item.code === filters.category);
  const heading = tradesmenHeading(filters, categories, place);
  const everyone = categories.reduce((sum, item) => sum + item.count, 0);

  return (
    <>
      {!filtered && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            url: absoluteUrl(TRADESMEN_PATH),
            name: "Tradesmen",
            description,
            breadcrumb: breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Tradesmen", path: TRADESMEN_PATH },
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
          {filtered ? (
            <>
              <li>
                <Link href={TRADESMEN_PATH} className="hover:text-ink hover:underline">
                  Tradesmen
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden="true" />
              <li aria-current="page" className="text-ink">
                {heading}
              </li>
            </>
          ) : (
            <li aria-current="page" className="text-ink">
              Tradesmen
            </li>
          )}
        </ol>
      </nav>

      <div className="enter-rise">
        <h1 className="mt-6 text-3xl md:text-4xl">{heading}</h1>
        <p className="mt-3 max-w-2xl text-muted">
          {category?.description ||
            "The trades and services around a property: who builds it, fixes it, secures it and keeps it running. Everyone here has been verified, and you reach them with an enquiry: no phone number or email address is shown."}
        </p>
      </div>
      {result && (
        <p className="mt-2 text-sm text-muted" role="status">
          {result.total === 1 ? "1 tradesman" : `${result.total} tradesmen`}
          {result.total_pages > 1 && ` · page ${result.page} of ${result.total_pages}`}
          {result.items.some((profile) => profile.sponsored) && " · sponsored profiles are shown first"}
        </p>
      )}

      {/* The categories as links, each with how many offer it: one tap narrows the list. */}
      {categories.length > 0 && (
        <nav aria-label="Service categories" className="mt-6">
          <Stagger as="ul" stagger={0.02} className="flex flex-wrap gap-2">
            {categories.map((item) => {
              const current = item.code === filters.category;
              return (
                <li key={item.code}>
                  <Link
                    href={tradesmenPath({ ...filters, category: current ? undefined : item.code, service: undefined })}
                    aria-current={current ? "true" : undefined}
                    className={cn(
                      chip,
                      current
                        ? "border-primary bg-primary text-on-primary"
                        : "border-line-strong bg-surface text-ink hover:border-primary hover:bg-primary-soft hover:text-primary-ink",
                    )}
                  >
                    {item.label}
                    <span className={cn("tabular-nums", current ? "text-on-primary" : "text-muted")}>
                      {item.count}
                      <span className="sr-only"> {item.count === 1 ? "tradesman" : "tradesmen"}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </Stagger>
        </nav>
      )}

      {/* A plain GET form: it works without JavaScript and the filtered list has its own address. */}
      <GetForm
        action={TRADESMEN_PATH}
        role="search"
        aria-label="Find a tradesman"
        className="mt-6 grid gap-4 rounded-xl border border-line bg-surface p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-[1.2fr_1.2fr_1fr_1fr_auto] lg:items-end"
      >
        <Field id="tradesmen-q" label="Keyword" className="sm:col-span-2 lg:col-span-1">
          <Input id="tradesmen-q" name="q" type="search" maxLength={100} defaultValue={filters.q ?? ""} placeholder="A name, a job, a place" />
        </Field>
        <Field id="tradesmen-service" label="Service">
          <SearchableSelect
            id="tradesmen-service"
            name="service"
            defaultValue={filters.service ?? ""}
            options={[
              { value: "", label: "Any service" },
              // Under their category, so the list reads like the directory itself.
              ...categories.map((item) => ({
                label: item.label,
                options: item.services.map((service) => ({ value: service.code, label: service.label, secondary: `(${service.count})` })),
              })),
            ]}
          />
        </Field>
        <Field id="tradesmen-country" label="Country">
          <SearchableSelect
            id="tradesmen-country"
            name="country"
            defaultValue={filters.country ?? ""}
            options={[{ value: "", label: "Any country" }, ...countries.map((country) => ({ value: country.code, label: country.name }))]}
          />
        </Field>
        <Field id="tradesmen-region" label="Region or province">
          <SearchableSelect
            id="tradesmen-region"
            name="region"
            defaultValue={filters.region ?? ""}
            options={[
              { value: "", label: "Any region" },
              ...countries
                .map((country) => ({
                  label: country.name,
                  options: regions.filter((region) => region.market_code === country.code).map((region) => ({ value: region.code, label: region.label })),
                }))
                .filter((group) => group.options.length > 0),
            ]}
          />
        </Field>
        {/* The category chosen above stays chosen when the form is sent, unless a service names another. */}
        {filters.category && !filters.service && <input type="hidden" name="category" value={filters.category} />}
        <div className="flex gap-3">
          <Button type="submit">Search</Button>
          {filtered && (
            <ButtonLink href={TRADESMEN_PATH} variant="secondary">
              Clear
            </ButtonLink>
          )}
        </div>
      </GetForm>

      {!result ? (
        <div className="mt-8 rounded-lg border border-dashed border-line-strong p-10 text-center">
          <h2 className="text-2xl">That search could not be run</h2>
          <p className="mx-auto mt-2 max-w-md text-muted">One of the filters is not available any more. Clear the filters and search again.</p>
          <ButtonLink href={TRADESMEN_PATH} variant="secondary" className="mt-6">
            Clear filters
          </ButtonLink>
        </div>
      ) : result.items.length === 0 ? (
        <div className="mt-8 rounded-lg border border-dashed border-line-strong p-10 text-center">
          <h2 className="text-2xl">
            {result.total > 0 ? `There is no page ${page} of these results` : filtered ? "No tradesmen match that search" : "No tradesmen are listed yet"}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-muted">
            {result.total > 0
              ? `This search has ${result.total === 1 ? "1 tradesman" : `${result.total} tradesmen`}.`
              : filtered
                ? "Try another service or a wider area, or clear the filters to see everyone."
                : everyone === 0
                  ? "Tradesmen appear here as soon as they list their services."
                  : "Tradesmen appear here as soon as they list their services."}
          </p>
          {(filtered || result.total > 0) && (
            <ButtonLink href={result.total > 0 ? tradesmenPath(filters) : TRADESMEN_PATH} variant="secondary" className="mt-6">
              {result.total > 0 ? "Go to page 1" : "Clear filters"}
            </ButtonLink>
          )}
        </div>
      ) : (
        <>
          <div className="mt-8">
            <ProfileGrid profiles={result.items} />
          </div>
          <Pagination
            page={result.page}
            totalPages={result.total_pages}
            hrefFor={(value) => tradesmenPath(filters, value)}
            label="Tradesmen"
            className="mt-10"
          />
        </>
      )}

      <section aria-labelledby="list-services-heading" className="mt-16 flex flex-col items-start gap-5 rounded-xl border border-line bg-primary-soft p-6 md:flex-row md:items-center md:justify-between md:p-8">
        <div>
          <h2 id="list-services-heading" className="text-xl">
            Offer a service?
          </h2>
          <p className="mt-1 max-w-2xl leading-relaxed text-muted">
            Agents, landlords, property managers, developers, solicitors and service providers can all list the services
            they offer here. It takes a minute once your role is verified.
          </p>
        </div>
        <ButtonLink href="/account/tradesman-listing" size="lg" className="shrink-0">
          List my services
        </ButtonLink>
      </section>
    </>
  );
}

export default function TradesmenPage({ searchParams }: Props) {
  return (
    <Container className="py-10 md:py-14">
      <ApiBoundary fallback={<div aria-busy="true" aria-label="Loading tradesmen" className="h-96 rounded-lg bg-sunken" />}>
        <Tradesmen searchParams={searchParams} />
      </ApiBoundary>
    </Container>
  );
}
