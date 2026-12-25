import {
  ArrowRight,
  BadgeCheck,
  BedDouble,
  Building2,
  CalendarClock,
  House,
  KeyRound,
  LandPlot,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Tag,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ProfileGrid } from "@/components/directory/profile-card";
import { PhotoTile, PhotoTileRow } from "@/components/landing/photo-tile";
import { RoleGroups } from "@/components/landing/role-groups";
import { SectionHeading } from "@/components/landing/section-heading";
import { VERIFIED_FAQ } from "@/components/listings/advertiser";
import { HeroSearch } from "@/components/listings/hero-search";
import { ListingGrid } from "@/components/listings/listing-card";
import { ListingRail } from "@/components/listings/listing-rail";
import { CountUp } from "@/components/motion/count-up";
import { HeroMotion } from "@/components/motion/hero-motion";
import { Reveal } from "@/components/motion/reveal";
import { Stagger } from "@/components/motion/stagger";
import { JsonLd } from "@/components/seo/json-ld";
import { ButtonLink } from "@/components/ui/button";
import { Container, containerClass } from "@/components/ui/container";
import { ErrorState } from "@/components/ui/error-state";
import { getDirectoryKinds, getDirectoryList } from "@/lib/api/server/directory";
import { getTrustSummary, listListings } from "@/lib/api/server/listings";
import { withTradesmenCount } from "@/lib/api/server/tradesmen";
import { PROFESSIONAL_REGISTER_PATH } from "@/lib/auth-validation";
import { load } from "@/lib/api/server/load";
import { getCatalogue } from "@/lib/api/server/reference";
import { SHORT_STAY, toLabels, type FacetCount, type Listing } from "@/lib/api/types";
import { RENTALS_LABEL, RENTALS_PATH, TRADESMEN_PATH, VENUES_PATH, directoryKindPath } from "@/lib/tradesmen";
import { formatMoney, pricePeriodLabel } from "@/lib/format";
import { cityArtwork, coverPhoto } from "@/lib/photos";
import { shortPlace } from "@/lib/places";
import { groupRoles } from "@/lib/roles";
import { buildSearchOptions } from "@/lib/search-options";
import { listingsHeading, listingsPath, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { ApiBoundary } from "@/components/api-boundary";

const homeTitle = "RightProperty365 | Property for sale, rentals and short-lets";
const homeDescription =
  "Search property for sale, rentals and short-lets from verified agents and owners. Send an enquiry and track it until the agent replies.";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "RightProperty365",
    locale: "en_GB",
    title: homeTitle,
    description: homeDescription,
    url: "/",
  },
};

/** Artwork for the category tiles, by category code. Any other category gets the generic icon. */
const categoryIcons: Record<string, LucideIcon> = {
  residential: House,
  commercial: Building2,
  land: LandPlot,
  "short-stay": BedDouble,
};

const steps = [
  { title: "Search", body: "Filter by city, suburb, property type and whether you want to buy or rent." },
  { title: "Enquire", body: "Send one request from the listing. It goes to the agent or owner through us, not around us." },
  { title: "Track", body: "You get a reference straight away and can see when your request is answered." },
];

const promises = [
  {
    icon: ShieldCheck,
    title: "Verified advertisers",
    body: "Every agent, agency, company and owner is verified before their listings appear, and their listings come down if they are no longer verified.",
  },
  {
    icon: RefreshCw,
    title: "Listings stay current",
    body: "Every listing comes down after 90 days unless the agent confirms it is still available.",
  },
  {
    icon: MessageSquare,
    title: "Enquiries you can track",
    body: "Each request gets a reference, so you can see when it was received and answered.",
  },
];

/**
 * The four sections beside buying: each has its own page, and each is named
 * here once. A venue is hired by the hour and is not a kind of rental; a host
 * is who you stay with; a tradesman is who you call.
 */
const sections: { href: string; title: string; body: string; icon: LucideIcon }[] = [
  { href: RENTALS_PATH, title: RENTALS_LABEL, body: "Homes to rent by the month, and places to stay by the night.", icon: KeyRound },
  { href: VENUES_PATH, title: "Venues", body: "Halls, meeting rooms and event spaces you hire by the hour.", icon: CalendarClock },
  { href: "/directory/hosts", title: "Hosts", body: "The people and businesses behind the short-lets, each verified.", icon: BedDouble },
  { href: TRADESMEN_PATH, title: "Tradesmen", body: "Builders, plumbers, electricians, security, cleaning and more.", icon: Wrench },
];

const chipClass =
  "flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-surface px-4 text-sm font-medium text-ink transition-colors hover:border-primary hover:bg-primary-soft hover:text-primary-ink";

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

/** Most listings first, then by name. The API returns facets by name. */
const byCount = (facet: FacetCount[]) =>
  [...facet].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

/** "Commercial" and "Land" become "Commercial and land". */
function sentenceList(labels: string[]): string {
  const [first, ...rest] = labels;
  if (!first) return "";
  const others = rest.map((label) => label.toLowerCase());
  if (others.length === 0) return first;
  return `${[first, ...others.slice(0, -1)].join(", ")} and ${others[others.length - 1]}`;
}

const RAIL_SIZE = 12;

/**
 * Everything the landing page shows that comes from the API: reference data
 * for the search form and tiles, the newest and featured listings, one row of
 * listings per deal type, and the directories with their counts.
 */
async function readHome() {
  const catalogue = await getCatalogue();
  const { sets } = catalogue;
  // The first category in the API's order leads the page; the rest share a row.
  // Short stays are not in that row: they have their own tile below, and their
  // own tab on Rentals & Short-Lets.
  const [mainCategory, ...restCategories] = sets.property_categories;
  const otherCategories = restCategories.filter(({ code }) => code !== SHORT_STAY);

  const [newest, featured, dealRows, otherRows, kinds, trust] = await Promise.all([
    listListings({ page_size: RAIL_SIZE }),
    listListings({ featured: true, page_size: 6 }),
    Promise.all(
      sets.deal_types.map(async (deal) => {
        const filters = { deal: deal.code, category: mainCategory?.code };
        return {
          title: listingsHeading(filters, { sets }),
          href: listingsPath(filters),
          // A row of rentals never shows a venue hired by the hour (API 0.68.0).
          page: await listListings({ ...filters, rental: deal.code === "rent" ? "let" : undefined, page_size: RAIL_SIZE }),
        };
      }),
    ),
    Promise.all(otherCategories.map(({ code }) => listListings({ category: code, page_size: RAIL_SIZE }))),
    getDirectoryKinds(),
    // The assurance is left out when its numbers cannot be read; the page does not fail for it.
    getTrustSummary().catch(() => null),
  ]);
  if (!newest) throw new Error("The listing search refused an unfiltered request.");

  const directoryLists = await Promise.all(kinds.map(({ code }) => getDirectoryList(code)));
  // Businesses that advertise listings of their own, busiest first.
  const advertisers = directoryLists
    .flatMap((list) => list?.profiles ?? [])
    .filter((profile) => profile.listing_count > 0 && !profile.agency)
    .sort((a, b) => b.listing_count - a.listing_count || a.name.localeCompare(b.name))
    .slice(0, 3);

  const others = otherRows
    .flatMap((page) => page?.items ?? [])
    .sort((a, b) => b.published_at.localeCompare(a.published_at))
    .slice(0, RAIL_SIZE);

  return {
    catalogue,
    newest,
    featured: featured?.items ?? [],
    dealRows: dealRows.map(({ page, ...row }) => ({ ...row, listings: page?.items ?? [] })),
    otherRow: { title: sentenceList(otherCategories.map(({ label }) => label)), listings: others },
    kinds,
    directories: await withTradesmenCount(kinds),
    advertisers,
    trust,
  };
}

/**
 * The hero frame: a wide photograph with the page's `h1` and the search
 * centred on it, with no box behind them; a white glow keeps the words
 * readable on the photo.
 * Used for the loaded page and for its loading state, so nothing moves when
 * the content arrives.
 *
 * Motion (`HeroMotion`): the photograph sits in a frame a little taller than
 * the hero, which drifts as the page scrolls; the panel rises into place as
 * the page paints. The `h1` and the photograph themselves are never hidden.
 */
function Hero({
  photo,
  eyebrow,
  caption,
  children,
  busy,
}: {
  /** The backdrop. Decorative: the property is named in `caption`. */
  photo?: ReactNode;
  eyebrow: string;
  caption?: ReactNode;
  children: ReactNode;
  busy?: boolean;
}) {
  return (
    <HeroMotion
      aria-busy={busy}
      aria-label={busy ? "Loading the home page" : undefined}
      // Above the sections that follow, and not clipped: a list opened from the search may reach past the hero.
      className="relative isolate z-10 border-b border-line bg-ink"
    >
      {/* Only the backdrop is clipped to the hero, so the photograph's extra height never shows. */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        {/* Taller than the hero by 8% at each end: the room the parallax moves in. */}
        {photo && (
          <div data-hero-photo className="absolute inset-x-0 -inset-y-[8%]">
            {photo}
          </div>
        )}
        {/* A dark tint over the whole photograph, not a box: white words stay readable whatever the photo shows. */}
        <div aria-hidden="true" className="absolute inset-0 bg-[rgb(0_0_0/0.5)]" />
      </div>
      <Container className="flex justify-center pb-8 pt-32 sm:pt-40 md:items-center md:py-12 lg:min-h-[30rem]">
        {/* Fully transparent: no box. The words are white on the tinted photo, with a dark shadow for the brightest photos. The fields inside stay solid. */}
        <div className="enter-rise w-full max-w-4xl p-5 text-center text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.7),0_0_14px_rgb(0_0_0/0.45)] sm:px-8 sm:py-6">
          <span aria-hidden="true" className="rule-brand mx-auto block w-12" />
          <p data-hero-item className="mt-3 text-sm font-semibold text-white">
            <BadgeCheck className="mr-1.5 inline size-4 align-[-0.2em]" aria-hidden="true" />
            {eyebrow}
          </p>
          <h1 className="mt-2 text-3xl leading-tight text-white sm:text-4xl">
            Find the <span className="mark-brand">right property</span> any day of the year
          </h1>
          <p data-hero-item className="mx-auto mt-2 max-w-2xl leading-relaxed text-white">
            Homes, commercial space and land from agents and owners we have checked. Send one
            enquiry and follow it until you get an answer.
          </p>
          <div data-hero-item>{children}</div>
        </div>
      </Container>
      {caption}
    </HeroMotion>
  );
}

/** The hero while the page loads: same frame, same heading, an empty search of the same height. */
function HomeFallback() {
  return (
    <Hero eyebrow="Verified property" busy>
      <div className="mt-4 h-[23.5rem] rounded-lg bg-white/15 sm:h-[16.5rem] lg:h-[9.5rem]" />
    </Hero>
  );
}

export default function HomePage() {
  return (
    <>
      <JsonLd data={organizationJsonLd()} />
      <JsonLd data={websiteJsonLd()} />
      <ApiBoundary fallback={<HomeFallback />}>
        <HomeContent />
      </ApiBoundary>
    </>
  );
}

async function HomeContent() {
  const loaded = await load(readHome);
  if (!loaded.ok) {
    return (
      <Container className="py-16 md:py-24">
        <h1 className="max-w-3xl text-4xl md:text-5xl">Find the right property any day of the year</h1>
        <ErrorState title="We could not load the listings." retryHref="/" className="mt-8 max-w-2xl" />
      </Container>
    );
  }

  const { catalogue, newest, featured, dealRows, otherRow, kinds, directories, advertisers, trust } = loaded.data;
  const verifiedAdvertisers = trust ? trust.verified_advertisers.organisations + trust.verified_advertisers.direct_owners : 0;
  const { sets } = catalogue;
  const { facets } = newest;
  const newIds = newest.items.slice(0, 6).map((listing) => listing.id);
  const searchOptions = buildSearchOptions(sets, facets, {}, catalogue.countries);
  // The countries that have listings, in the API's order (most listings first).
  const countries = catalogue.countries.filter((country) => (country.listing_count ?? 0) > 0);
  // "For professionals" is about the people who work in property: the group of
  // seeker roles (the only one that needs no verification) is left out of it.
  const roleGroups = groupRoles(sets.account_roles).filter((group) =>
    group.roles.some((role) => role.requiresVerification),
  );
  const periods = toLabels(sets.price_periods);
  const cities = byCount(facets.city);
  const suburbs = byCount(facets.suburb);
  // A featured listing lends the hero its photograph; without one, the newest does.
  const heroListing = [...featured, ...newest.items].find((listing) => listing.photos.length > 0);
  const heroPhoto = heroListing && coverPhoto(heroListing.photos);
  // Every listing loaded for this page, to lend a photo to a city without artwork.
  const pool: Listing[] = [...newest.items, ...featured, ...dealRows.flatMap((row) => row.listings), ...otherRow.listings];

  const stats = [
    { value: newest.total, label: "properties listed" },
    { value: cities.length, label: "cities and towns" },
    { value: kinds.reduce((sum, kind) => sum + kind.count, 0), label: "professionals and businesses" },
  ];

  return (
    <>
      <Hero
        eyebrow="Verified property"
        photo={
          heroPhoto &&
          (heroPhoto.bundled ? (
            <Image
              src={heroPhoto.src}
              alt=""
              fill
              sizes="100vw"
              placeholder="blur"
              loading="eager"
              fetchPriority="high"
              className="object-cover"
            />
          ) : (
            // An uploaded photo: the API's stored sizes are its srcset.
            // eslint-disable-next-line @next/next/no-img-element -- served by the API in three stored sizes
            <img
              src={heroPhoto.url}
              srcSet={heroPhoto.srcSet}
              sizes={heroPhoto.srcSet ? "100vw" : undefined}
              alt=""
              loading="eager"
              fetchPriority="high"
              className="absolute inset-0 size-full object-cover"
            />
          ))
        }
        caption={
          heroListing && (
            <Link
              href={`/listings/${heroListing.slug}`}
              className="absolute bottom-4 right-4 hidden max-w-xs rounded-md bg-surface px-3 py-2 text-sm shadow-md hover:underline xl:block"
            >
              <span className="block font-semibold text-ink">
                {formatMoney(heroListing.price)}
                {heroListing.price_period && (
                  <span className="font-normal text-muted"> {pricePeriodLabel(heroListing.price_period, periods)}</span>
                )}
              </span>
              <span className="block truncate text-muted">
                {[heroListing.title, shortPlace(heroListing)].filter(Boolean).join(", ")}
              </span>
            </Link>
          )
        }
      >
        <HeroSearch options={searchOptions} className="mt-4" />
      </Hero>

      {/* Trust strip: three counts from the API. */}
      <section aria-label="RightProperty365 in numbers" className="bg-brand text-on-brand">
        <Container>
          <Stagger as="dl" className="grid grid-cols-3 divide-x divide-on-brand/25 py-6 text-center md:py-8">
            {stats.map((stat) => (
              <div key={stat.label} className="flex flex-col-reverse px-2">
                <dt className="mt-1 text-sm text-on-brand/85">{stat.label}</dt>
                <dd className="text-2xl font-bold tabular-nums text-on-brand md:text-4xl">
                  <CountUp value={stat.value} />
                </dd>
              </div>
            ))}
          </Stagger>
        </Container>
      </section>

      {/* Assurance: the API's own numbers, and what Verified does and does not mean. Left out when they cannot be read. */}
      {trust && trust.public_listings > 0 && (
        <section aria-labelledby="trust-heading" className="border-b border-line bg-success-soft">
          <Stagger className={`${containerClass} flex flex-col gap-3 py-5 md:flex-row md:items-center md:gap-8`}>
            <h2 id="trust-heading" className="flex shrink-0 items-center gap-2 font-sans text-base font-semibold tracking-normal text-ink">
              <BadgeCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
              <span>
                {plural(trust.public_listings, "listing", "listings")}
                {trust.listings_from_verified_advertisers === trust.public_listings
                  ? " · all from verified agents, agencies and owners"
                  : ` · ${trust.listings_from_verified_advertisers} from verified agents, agencies and owners`}
                <span className="block text-sm font-normal text-muted">
                  {plural(verifiedAdvertisers, "verified professional or owner", "verified professionals and owners")}
                </span>
              </span>
            </h2>
            <p className="text-sm leading-relaxed text-ink">
              Verified means we reviewed the documents of whoever advertises a property before their listings
              appeared. It is a check of the advertiser, not an inspection of the property.{" "}
              <Link href={VERIFIED_FAQ} className="font-medium text-primary-ink underline underline-offset-2 hover:no-underline">
                What Verified means
              </Link>
            </p>
          </Stagger>
        </section>
      )}

      {newest.items.length > 0 ? (
        <Container className="pt-10 md:pt-14">
          <SectionHeading
            title="New listings"
            note="The newest properties on the market."
            href="/listings"
            linkLabel="View all"
          />
          <ListingRail label="New listings" listings={newest.items.slice(0, 8)} newIds={newIds} periods={periods} className="mt-5" />
        </Container>
      ) : (
        <Container className="pt-10 md:pt-14">
          <p className="rounded-lg border border-dashed border-line-strong p-10 text-center text-muted">
            No properties are listed yet. New listings appear here as soon as they are published.
          </p>
        </Container>
      )}

      {featured.length > 0 && (
        <section className="mt-14 border-y border-line bg-primary-soft md:mt-20">
          <Container className="py-10 md:py-14">
            <SectionHeading
              title="Featured homes"
              note="Properties our agencies have chosen to put forward this week."
            />
            <div className="mt-5">
              <ListingGrid listings={featured.slice(0, 6)} periods={periods} placement="home" />
            </div>
          </Container>
        </section>
      )}

      {(cities.length > 0 || countries.length > 1) && (
        <Container className="pt-10 md:pt-14">
          <SectionHeading
            title={cities.length > 0 ? "Explore by city" : "Explore by country"}
            note="See what is on the market where you want to live or work."
          />
          {countries.length > 1 && (
            <nav aria-label="Countries with listings" className="mt-6">
              <Stagger as="ul" stagger={0.03} className="flex flex-wrap gap-2">
                {countries.map((country) => (
                  <li key={country.code}>
                    <Link href={listingsPath({ country: country.code })} className={chipClass}>
                      {country.name}
                      <span className="tabular-nums text-muted">
                        {country.listing_count}
                        <span className="sr-only"> {country.listing_count === 1 ? "property" : "properties"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </Stagger>
            </nav>
          )}
          {cities.length > 0 && (
          <PhotoTileRow className="mt-5">
            {cities.map((city) => {
              // Cities without their own artwork borrow a photo from a listing there.
              const artwork = cityArtwork(city.code);
              const borrowed = coverPhoto(pool.find((listing) => listing.city?.code === city.code)?.photos ?? []);
              return (
                <PhotoTile
                  key={city.code}
                  href={listingsPath({ city: city.code })}
                  title={city.label}
                  count={plural(city.count, "property", "properties")}
                  photo={artwork ? { src: artwork, bundled: true } : borrowed}
                />
              );
            })}
          </PhotoTileRow>
          )}

          {suburbs.length > 0 && (
            <>
              <h3 className="mt-10 text-lg">Popular suburbs</h3>
              <Stagger as="ul" stagger={0.03} className="mt-4 flex flex-wrap gap-2">
                {suburbs.map((suburb) => (
                  <li key={suburb.code}>
                    <Link href={listingsPath({ suburb: suburb.code })} className={chipClass}>
                      {suburb.label}
                      <span className="tabular-nums text-muted">
                        {suburb.count}
                        <span className="sr-only"> {suburb.count === 1 ? "property" : "properties"}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </Stagger>
            </>
          )}
        </Container>
      )}

      {dealRows.map(
        (row) =>
          row.listings.length > 0 && (
            <Container key={row.href} className="pt-10 md:pt-14">
              <SectionHeading title={row.title} href={row.href} linkLabel="View all" />
              <ListingRail label={row.title} listings={row.listings} newIds={newIds} periods={periods} className="mt-5" />
            </Container>
          ),
      )}

      {otherRow.listings.length > 0 && (
        <Container className="pt-10 md:pt-14">
          <SectionHeading title={otherRow.title} />
          <ListingRail label={otherRow.title} listings={otherRow.listings} newIds={newIds} periods={periods} className="mt-5" />
        </Container>
      )}

      <section className="mt-14 border-y border-line bg-accent-soft md:mt-20">
        <Container className="py-10 md:py-14">
          <SectionHeading title="Browse by category" />
          <Stagger as="ul" className="mt-8 grid gap-4 md:grid-cols-2">
            {sets.property_categories.map((category) => {
              const Icon = categoryIcons[category.code] ?? Tag;
              // What the category covers: its property types, from the API.
              const types = sets.property_types
                .filter((type) => type.parent_code === category.code)
                .map((type) => type.label);
              return (
                <li key={category.code}>
                  <Link
                    href={listingsPath({ category: category.code })}
                    className="group frame-brand flex h-full items-center gap-4 rounded-lg border border-line bg-surface p-5 shadow-xs transition-shadow hover:shadow-md"
                  >
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-ink">
                      <Icon className="size-6" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink group-hover:underline">{category.label}</span>
                      {types.length > 0 && <span className="block text-sm text-muted">{sentenceList(types)}</span>}
                    </span>
                    <span className="text-lg font-bold tabular-nums text-ink">
                      <CountUp value={facets.category.find((item) => item.code === category.code)?.count ?? 0} />
                      <span className="sr-only"> properties</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </Stagger>
        </Container>
      </section>

      <Container className="pt-10 md:pt-14">
        {advertisers.length > 0 && (
          <>
            <SectionHeading
              title="Real Estate Agencies with the most listings"
              note="The businesses marketing the most property on RightProperty365 today."
              href="/directory/agencies"
              linkLabel="All agencies"
            />
            <div className="mt-5">
              <ProfileGrid profiles={advertisers} />
            </div>
          </>
        )}

        {/*
          Four sections that are each their own page, said once. The full list
          of professionals (agencies, agents, solicitors, ...) is the directory,
          one link away, not repeated here.
        */}
        <SectionHeading
          title="More than buying and selling"
          note="Somewhere to rent or stay, a space for an event, and the people who host and who keep a property running."
          href="/directory"
          linkLabel="All professionals"
          className={advertisers.length > 0 ? "mt-10 md:mt-14" : undefined}
        />
        <Stagger as="ul" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {sections.map(({ href, title, body, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="group frame-brand flex h-full flex-col gap-3 rounded-lg border border-line bg-surface p-5 shadow-xs transition-shadow hover:shadow-md"
              >
                <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary-ink">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <span className="block font-semibold text-ink group-hover:underline">{title}</span>
                <span className="block text-sm leading-relaxed text-muted">{body}</span>
              </Link>
            </li>
          ))}
        </Stagger>
      </Container>

      <section className="mt-14 bg-brand text-on-brand md:mt-20">
        <Container className="py-10 md:py-14">
          <SectionHeading
            inverse
            title="How it works"
            note="Three steps, and you always know where your enquiry stands."
            href="/faq"
            linkLabel="Questions and answers"
          />
          <Stagger as="ol" stagger={0.1} className="mt-8 grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-lg border border-line bg-surface p-6 text-ink shadow-xs">
                <span
                  aria-hidden="true"
                  className="flex size-11 items-center justify-center rounded-full border-2 border-line-accent text-lg font-bold text-primary-ink"
                >
                  {index + 1}
                </span>
                <h3 className="mt-5 text-xl">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{step.body}</p>
              </li>
            ))}
          </Stagger>

          <Stagger as="ul" className="mt-12 grid gap-8 md:grid-cols-3">
            {promises.map(({ icon: Icon, title, body }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-1 size-6 shrink-0 text-brand-accent" aria-hidden="true" />
                <div>
                  <h3 className="text-lg text-on-brand">{title}</h3>
                  <p className="mt-1 leading-relaxed text-on-brand/85">{body}</p>
                </div>
              </li>
            ))}
          </Stagger>
        </Container>
      </section>

      {/*
        "For professionals": first the Professionals directory, every kind with
        its count, then the roles a professional, business or owner can register
        as. The seeker roles are not here: this section is not about them. Both
        halves come from the API, and each is left out when it has nothing.
      */}
      {(directories.length > 0 || roleGroups.length > 0) && (
        <Container className="pt-10 md:pt-14">
          <section id="for-professionals" aria-labelledby="professionals-heading">
            {directories.length > 0 && (
              <>
                <SectionHeading
                  id="professionals-heading"
                  title="Professionals directory"
                  note="The people and businesses behind property, each checked before they appear."
                  href="/directory"
                  linkLabel="All professionals"
                />
                <Stagger as="ul" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {directories.map((kind) => (
                    <li key={kind.code}>
                      <Link
                        href={directoryKindPath(kind.code)}
                        className="group frame-brand flex h-full items-start gap-4 rounded-lg border border-line bg-surface p-5 shadow-xs transition-shadow hover:shadow-md"
                      >
                        <CountUp value={kind.count} className="min-w-10 text-3xl font-bold text-primary-ink" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-ink group-hover:underline">{kind.label}</span>
                          <span className="mt-1 block text-sm leading-relaxed text-muted">{kind.description}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </Stagger>
              </>
            )}
            {roleGroups.length > 0 && (
              <>
                <SectionHeading
                  id={directories.length > 0 ? "roles-heading" : "professionals-heading"}
                  title="Join as a professional"
                  note="Choose how you work with property when you create an account. Each of these roles is active once we have verified it."
                  className={directories.length > 0 ? "mt-10 md:mt-14" : undefined}
                />
                <div className="mt-5">
                  <RoleGroups groups={roleGroups} />
                </div>
              </>
            )}
            <Reveal className="mt-6 flex flex-col items-start gap-5 rounded-xl border border-line bg-primary-soft p-6 md:flex-row md:items-center md:justify-between md:p-8">
              <div>
                <h3 className="text-xl">Work in property?</h3>
                <p className="mt-1 max-w-2xl leading-relaxed text-muted">
                  Register, choose your role and send us your details. Once we have verified you,
                  the role is active on your account. Roles with a public profile get one with
                  a Verified badge, and enquiries reach you in your request inbox.
                </p>
              </div>
              <ButtonLink href={PROFESSIONAL_REGISTER_PATH} size="lg" className="shrink-0">
                Register as a professional
                <ArrowRight className="size-4" aria-hidden="true" />
              </ButtonLink>
            </Reveal>
          </section>
        </Container>
      )}
    </>
  );
}
