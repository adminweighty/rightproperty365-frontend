import { countryInSentence } from "@/lib/countries";
import { faqAnswerText, type FaqCategory } from "@/lib/faq";
import { SHORT_STAY } from "@/lib/api/types";
import { RENTALS_LABEL, directoryKindPath } from "@/lib/tradesmen";
import type {
  AdvertiserType,
  DirectoryKindInfo,
  DirectoryProfile,
  Listing,
  ListingQuery,
  Country,
  ListingSort,
  ReferenceItem,
  ReferenceSets,
} from "@/lib/api/types";
import { env } from "@/lib/env";
import { formatMoney, pricePeriodLabel } from "@/lib/format";
import { logoUrl } from "@/lib/logos";
import { formatBbox, parseBbox } from "@/lib/map";
import { isNight } from "@/lib/nights";
import { coverPhoto } from "@/lib/photos";
import { aggregateRatingJsonLd, type RatingSummary } from "@/lib/reviews";
import { joinPlaces, shortPlace } from "@/lib/places";

/**
 * SEO helpers for the public pages. The indexing policy they implement is
 * documented in docs/seo.md; change both together.
 *
 * Nothing here knows a deal, category, city or directory by name: labels and
 * valid codes are passed in from the API's reference data.
 */

export const SITE_NAME = "RightProperty365";

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  return `${env.siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

// ---- Listing search (/listings) -------------------------------------------

/**
 * What the API contributes to search pages: the reference data, and the
 * countries a search may name (code and name). There is no default country.
 */
export type SearchContext = { sets: ReferenceSets; countries?: Pick<Country, "code" | "name">[] };

/** Listings per result page. */
export const LISTINGS_PAGE_SIZE = 12;
/** Listings per page of the map view: the API's largest page, so most areas fit on one map. */
export const MAP_PAGE_SIZE = 48;

export const listingSorts: ListingSort[] = ["newest", "oldest", "price_asc", "price_desc", "area_desc", "relevance"];
export const advertiserTypes: AdvertiserType[] = ["agency", "private"];
/** The choices of "listed in the last N days". Any value from 1 to 365 is accepted in an address. */
export const listedWithinChoices = [1, 7, 14, 30, 90];
/** The kinds of place the single "Location" select of the hero search can name: `location=region:harare`. */
export const locationKinds = ["country", "region", "city", "suburb"] as const;
export type LocationKind = (typeof locationKinds)[number];

export { SHORT_STAY };

/** The stored code of the deal "to rent". The section people see is "Rentals & Short-Lets". */
const RENT = "rent";

/** The filters a visitor can set, in the order they appear in a URL. */
export type ListingFilters = {
  deal?: string;
  /**
   * Long-term rentals or short-lets only (API 0.68.0). Without it, a search
   * of rentals shows both; venues hired by the hour are never among them
   * (they have their own page, /venues).
   */
  rental?: "long" | "short";
  category?: string;
  property_type?: string;
  /** Short stays: the first night and the day of leaving (`YYYY-MM-DD`). Both or neither. */
  check_in?: string;
  check_out?: string;
  /** Short stays that sleep at least this many. */
  guests_min?: number;
  /** An ISO 3166-1 alpha-2 country code. */
  country?: string;
  region?: string;
  city?: string;
  suburb?: string;
  min_price?: string;
  max_price?: string;
  /** ISO 4217 code the price filters are in. Needed only when no country is chosen. */
  currency?: string;
  bedrooms_min?: number;
  bedrooms_max?: number;
  bathrooms_min?: number;
  bathrooms_max?: number;
  floor_area_min?: string;
  floor_area_max?: string;
  land_area_min?: string;
  land_area_max?: string;
  features?: string[];
  listed_within_days?: number;
  advertiser_type?: AdvertiserType;
  has_photos?: boolean;
  reference?: string;
  q?: string;
  /** `west,south,east,north`: only listings on the map inside this box (API 0.29.0). */
  bbox?: string;
  sort?: ListingSort;
  /**
   * The Map view (`view=map`). Not a filter of the API: it changes what the
   * page shows (only listings with a location, 48 a page), so it is kept in
   * every link of the page and is never part of a canonical address.
   */
  view?: "map";
};

export const filterParams = [
  "deal",
  "rental",
  "category",
  "property_type",
  "check_in",
  "check_out",
  "guests_min",
  "country",
  "region",
  "city",
  "suburb",
  "min_price",
  "max_price",
  "currency",
  "bedrooms_min",
  "bedrooms_max",
  "bathrooms_min",
  "bathrooms_max",
  "floor_area_min",
  "floor_area_max",
  "land_area_min",
  "land_area_max",
  "features",
  "listed_within_days",
  "advertiser_type",
  "has_photos",
  "reference",
  "q",
  "bbox",
  "sort",
  "view",
] as const;
/**
 * `location` is the hero search's single select (`location=city:harare`) and
 * `advanced` opens the advanced search panel. Neither is a filter of its own:
 * the canonical address never carries them.
 */
const knownParams = new Set<string>([...filterParams, "page", "location", "advanced"]);

/** /listings with the given filters, always in the same parameter order, empty values left out. */
export function listingsPath(filters: ListingFilters = {}, page = 1): string {
  const query = new URLSearchParams();
  for (const key of filterParams) {
    const value = filters[key];
    if (value === undefined || value === "") continue;
    if (Array.isArray(value)) value.forEach((item) => query.append(key, item));
    else query.set(key, String(value));
  }
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `/listings?${text}` : "/listings";
}

const labelOf = (items: ReferenceItem[], code: string | undefined) =>
  items.find((item) => item.code === code)?.label;

const lowerFirst = (text: string) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;

/** "For sale" and "To rent" become "for sale and to rent". */
const joinLabels = (labels: string[]) =>
  labels.length < 2
    ? (labels[0] ?? "")
    : `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;

/** Categories whose label is an adjective and so needs "property" after it: "Residential property". */
const ADJECTIVE_CATEGORIES = new Set(["residential", "commercial", "industrial", "agricultural"]);

/**
 * The heading of a result page, built from reference labels:
 * "Property for sale", "Residential property for sale in Harare", "Short
 * stays", "Property in the United Kingdom".
 *
 * A place is named only when the visitor chose one. The site lists property
 * from any country, so with no place chosen the heading names none; there is
 * no default country. With a place, it is the narrowest one chosen (suburb
 * and city, else region, else country), followed by the country when that
 * was chosen as well.
 */
/** True when the search asks for nights or guests, which only short stays have. */
export const isStaySearch = (filters: Pick<ListingFilters, "check_in" | "check_out" | "guests_min">) =>
  filters.check_in !== undefined || filters.check_out !== undefined || filters.guests_min !== undefined;

export function listingsHeading(
  filters: Pick<
    ListingFilters,
    "deal" | "rental" | "category" | "property_type" | "country" | "region" | "city" | "suburb" | "check_in" | "check_out" | "guests_min"
  >,
  { sets, countries = [] }: SearchContext,
): string {
  const type = labelOf(sets.property_types, filters.property_type);
  // Stay dates and a number of guests are a search of short stays, whether or not the category was chosen.
  const categoryCode = filters.category ?? (isStaySearch(filters) ? SHORT_STAY : undefined);
  const category = labelOf(sets.property_categories, categoryCode);
  const deal = labelOf(sets.deal_types, filters.deal);
  const suburb = sets.suburbs.find((item) => item.code === filters.suburb);
  const city = labelOf(sets.cities, filters.city) ?? labelOf(sets.cities, suburb?.parent_code ?? undefined);

  // An adjective needs its noun ("Residential property"); a label that is
  // already a noun phrase stands alone ("Land", "Short stays").
  const noun =
    type ??
    (category
      ? ADJECTIVE_CATEGORIES.has(categoryCode ?? "")
        ? `${category} property`
        : category
      : "Property");
  // The narrowest place chosen: suburb and city, else the region, else the country.
  const region = labelOf(sets.regions, filters.region);
  const country = countries.find((item) => item.code === filters.country);
  const narrower = joinPlaces([suburb?.label, city]) || region;
  const place = narrower
    ? joinPlaces([narrower, country?.name])
    : country && countryInSentence(country.code, country.name);
  const where = place ? ` in ${place}` : "";

  // Rentals (API 0.68.0): the section is "Rentals & Short-Lets"; its two
  // kinds are "Long-term rentals" and "Short-lets". A narrower search keeps
  // its noun: "Flats for long-term rental in Harare".
  const plain = !type && !category;
  if (filters.rental === "long") return plain ? `Long-term rentals${where}` : `${noun} for long-term rental${where}`;
  if (filters.rental === "short") {
    return plain || (!type && categoryCode === SHORT_STAY) ? `Short-lets${where}` : `${noun} for short-let${where}`;
  }
  if (filters.deal === RENT && plain) return `${RENTALS_LABEL}${where}`;
  if (deal) return `${noun} ${deal.toLowerCase()}${where}`;
  if (type || category || where) return `${noun}${where}`;
  const deals = joinLabels(sets.deal_types.map((item) => item.label.toLowerCase()));
  return `${noun}${deals ? ` ${deals}` : ""}`;
}

export type ListingsSearch = {
  /** The valid filters, for the form defaults and for links to other pages of the result. */
  filters: ListingFilters;
  page: number;
  /** What to send to GET /v1/listings. */
  query: ListingQuery;
  /**
   * True for the result pages we allow into search engines (docs/seo.md): no
   * filter, deal, category, deal + category, and one place (country, region
   * or city) alone or with a deal. Still needs results before it is indexed.
   */
  curated: boolean;
  /** True when `advanced=1` asked for the advanced search panel to be open. */
  advanced: boolean;
  /** "map" for the Map view; only when a map can be shown (`env.map`). */
  view: "list" | "map";
  /** The page's own URL in canonical parameter order (page 2 and later keep `page`). */
  canonicalPath: string;
  heading: string;
  title: string;
  description: string;
};

type RawParams = Record<string, string | string[] | undefined>;
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const all = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value : value ? [value] : []).flatMap((item) => item.split(",")).filter(Boolean);

const AMOUNT = /^[0-9]{1,12}(\.[0-9]{1,2})?$/;

/** Reads the search parameters, checks every code against the reference data and decides indexability. */
export function parseListingsSearch(params: RawParams, context: SearchContext): ListingsSearch {
  const { sets } = context;
  let invalid = Object.entries(params).some(([key, value]) => !knownParams.has(key) && first(value));

  const text = (key: string) => first(params[key])?.trim() || undefined;
  const code = (key: string, items: ReferenceItem[]) => {
    const value = text(key);
    if (value === undefined) return undefined;
    if (items.some((item) => item.code === value)) return value;
    invalid = true;
    return undefined;
  };
  const amount = (key: string) => {
    const value = text(key);
    if (value === undefined) return undefined;
    if (AMOUNT.test(value)) return value;
    invalid = true;
    return undefined;
  };
  const count = (key: string, min: number, max: number) => {
    const value = text(key);
    if (value === undefined) return undefined;
    if (/^[0-9]{1,4}$/.test(value) && Number(value) >= min && Number(value) <= max) return Number(value);
    invalid = true;
    return undefined;
  };

  const countries = (context.countries ?? []).map(({ code }) => ({ code }) as ReferenceItem);
  const oneOf = <T extends string>(key: string, values: readonly T[]) => {
    const value = text(key);
    if (value === undefined) return undefined;
    if ((values as readonly string[]).includes(value)) return value as T;
    invalid = true;
    return undefined;
  };

  // Written again in the one form the map writes, so the same box is the same address.
  function bboxValue() {
    const value = text("bbox");
    if (value === undefined) return undefined;
    const box = parseBbox(value);
    if (box) return formatBbox(box) ?? undefined;
    invalid = true;
    return undefined;
  }

  const night = (key: string) => {
    const value = text(key);
    if (value === undefined) return undefined;
    if (isNight(value)) return value;
    invalid = true;
    return undefined;
  };
  const countryCode = (key: string) => {
    const value = text(key)?.toUpperCase();
    if (value === undefined) return undefined;
    if (countries.some((item) => item.code === value)) return value;
    invalid = true;
    return undefined;
  };
  // Any ISO 4217 code: which currencies have listings is for the API to say.
  const currencyCode = () => {
    const value = text("currency")?.toUpperCase();
    if (value === undefined) return undefined;
    if (/^[A-Z]{3}$/.test(value)) return value;
    invalid = true;
    return undefined;
  };

  // `rental=let` is what the page itself asks the API for (both kinds, never a
  // venue), so a saved search may carry it: it reads as no choice of kind.
  const rental = oneOf("rental", ["long", "short", "let"]);
  const filters: ListingFilters = {
    deal: code("deal", sets.deal_types),
    rental: rental === "let" ? undefined : rental,
    category: code("category", sets.property_categories),
    property_type: code("property_type", sets.property_types),
    // Whether the two dates make a stay the listings can take is for the API to say.
    check_in: night("check_in"),
    check_out: night("check_out"),
    guests_min: count("guests_min", 1, 100),
    // Country codes are upper case in the API; an address may carry either.
    country: countryCode("country"),
    region: code("region", sets.regions),
    city: code("city", sets.cities),
    suburb: code("suburb", sets.suburbs),
    min_price: amount("min_price"),
    max_price: amount("max_price"),
    currency: currencyCode(),
    bedrooms_min: count("bedrooms_min", 0, 50),
    bedrooms_max: count("bedrooms_max", 0, 50),
    bathrooms_min: count("bathrooms_min", 0, 50),
    bathrooms_max: count("bathrooms_max", 0, 50),
    floor_area_min: amount("floor_area_min"),
    floor_area_max: amount("floor_area_max"),
    land_area_min: amount("land_area_min"),
    land_area_max: amount("land_area_max"),
    listed_within_days: count("listed_within_days", 1, 365),
    advertiser_type: oneOf("advertiser_type", advertiserTypes),
    has_photos: oneOf("has_photos", ["true"]) ? true : undefined,
    reference: text("reference")?.slice(0, 40),
    q: text("q")?.slice(0, 100),
    bbox: bboxValue(),
    // A site with no map tiles has no Map view: the address shows the list.
    view: oneOf("view", ["map"]) && env.map ? "map" : undefined,
  };
  if (text("view") === "map" && !env.map) invalid = true;

  // The hero search's single "Location" select: `location=region:harare`
  // stands for `region=harare`. A place given by its own parameter wins.
  const location = text("location");
  if (location !== undefined) {
    const [kind, value] = location.split(":");
    const known: Record<LocationKind, ReferenceItem[]> = {
      country: countries,
      region: sets.regions,
      city: sets.cities,
      suburb: sets.suburbs,
    };
    const items = known[kind as LocationKind];
    const wanted = kind === "country" ? value?.toUpperCase() : value;
    if (wanted && items?.some((item) => item.code === wanted)) filters[kind as LocationKind] ??= wanted;
    else invalid = true;
  }

  // A kind of rental is a search of rentals: it names the deal, and it cannot go with a sale.
  if (rental !== undefined) {
    if (filters.deal === undefined && sets.deal_types.some((item) => item.code === RENT)) filters.deal = RENT;
    else if (filters.deal !== RENT) {
      filters.rental = undefined;
      invalid = true;
    }
  }

  if (filters.min_price && filters.max_price && Number(filters.max_price) < Number(filters.min_price)) {
    filters.max_price = undefined;
    invalid = true;
  }

  const features = [...new Set(all(params.features))];
  const knownFeatures = features.filter((value) => sets.listing_features.some((item) => item.code === value));
  if (knownFeatures.length !== features.length || features.length > 20) invalid = true;
  if (knownFeatures.length > 0) filters.features = knownFeatures.slice(0, 20);

  const sort = text("sort");
  if (sort !== undefined) {
    if (listingSorts.includes(sort as ListingSort)) filters.sort = sort as ListingSort;
    else invalid = true;
  }

  const page = text("page") === undefined ? 1 : (count("page", 1, 9999) ?? 1);

  // Everything except deal, category, country, region and city is a refinement.
  const curatedKeys: (keyof ListingFilters)[] = ["deal", "category", "country", "region", "city"];
  const refined = filterParams.some((key) => !curatedKeys.includes(key) && filters[key] !== undefined);
  // One place at a time (a country, a region or a city), alone or with a deal,
  // and never with a category as well.
  const places = [filters.country, filters.region, filters.city].filter((value) => value !== undefined).length;
  const curated = !invalid && !refined && places <= 1 && !(places === 1 && filters.category);

  const base = listingsHeading(filters, context);
  const heading = filters.q ? `${base} matching "${filters.q}"` : base;
  const { view, ...apiFilters } = filters;
  const map = view === "map";
  // Rentals & Short-Lets never shows a venue hired by the hour: without a
  // kind chosen, the API is asked for both kinds together ("let"). Somebody
  // who names a venue's property type asked for venues, and gets them.
  const hourlyType = sets.property_types.some((item) => item.code === filters.property_type && item.hourly_bookable);
  const apiRental = filters.rental ?? (filters.deal === RENT && !hourlyType ? ("let" as const) : undefined);

  return {
    filters,
    page,
    query: {
      // Price filters apply in `currency`, else in the currency of the chosen
      // country (the API works that out); nothing is converted and nothing is
      // assumed. With neither, the API refuses a price filter.
      ...apiFilters,
      rental: apiRental,
      // The map shows only listings with a location: those in its box, or before
      // there is a box, every one that has a pin.
      has_location: map && !filters.bbox ? true : undefined,
      page,
      page_size: map ? MAP_PAGE_SIZE : LISTINGS_PAGE_SIZE,
    },
    advanced: text("advanced") === "1",
    view: map ? "map" : "list",
    curated,
    canonicalPath: listingsPath(
      {
        deal: filters.deal,
        category: filters.category,
        country: filters.country,
        region: filters.region,
        city: filters.city,
      },
      page,
    ),
    heading,
    title: page > 1 ? `${heading}, page ${page}` : heading,
    description: `Browse ${lowerFirst(base)} from verified agents and owners. Send an enquiry and track it until you get a reply.`,
  };
}

// ---- Listing detail --------------------------------------------------------

export function listingPath(listing: Pick<Listing, "slug">): string {
  return `/listings/${listing.slug}`;
}

export function profilePath(profile: { kind: string; slug: string }): string {
  return `/directory/${profile.kind}/${profile.slug}`;
}

/** " in Avondale, Harare", or nothing for a listing that names no place. */
const inPlace = (listing: Listing) => {
  const place = shortPlace(listing);
  return place ? ` in ${place}` : "";
};

export function listingSeoTitle(listing: Listing): string {
  return `${listing.title} ${listing.deal.label.toLowerCase()}${inPlace(listing)}`;
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

export function listingSeoDescription(listing: Listing): string {
  const price = `${formatMoney(listing.price)}${listing.price_period ? ` ${pricePeriodLabel(listing.price_period)}` : ""}`;
  const facts = [
    listing.max_guests != null && `Sleeps ${listing.max_guests}`,
    listing.bedrooms !== null && plural(listing.bedrooms, "bedroom"),
    listing.bathrooms !== null && plural(listing.bathrooms, "bathroom"),
    listing.min_nights != null && listing.min_nights > 1 && `Minimum stay ${plural(listing.min_nights, "night")}`,
  ]
    .filter(Boolean)
    .join(", ");
  return `${listing.property_type.label} ${listing.deal.label.toLowerCase()}${inPlace(listing)} for ${price}${facts ? `. ${facts}` : ""}. ${listing.summary}`;
}

// ---- JSON-LD ---------------------------------------------------------------
// Google shows no rich result for real-estate listings; this markup is for
// machine understanding. Breadcrumb and Organization are supported features.

type JsonLd = Record<string, unknown>;
export type Crumb = { name: string; path: string };

export function breadcrumbJsonLd(crumbs: Crumb[]): JsonLd {
  return {
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

/** The FAQ page: one `Question` per entry, with its answer as plain text. */
export function faqJsonLd(categories: FaqCategory[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": absoluteUrl("/faq#faq"),
    url: absoluteUrl("/faq"),
    name: "Frequently asked questions",
    isPartOf: { "@id": absoluteUrl("/#website") },
    mainEntity: categories.flatMap((category) =>
      category.questions.map((faq) => ({
        "@type": "Question",
        "@id": absoluteUrl(`/faq#${faq.id}`),
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faqAnswerText(faq.answer) },
      })),
    ),
  };
}

export function organizationJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": absoluteUrl("/#organization"),
    name: SITE_NAME,
    url: absoluteUrl("/"),
    logo: absoluteUrl("/app-icon-512x512.png"),
  };
}

export function websiteJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": absoluteUrl("/#website"),
    name: SITE_NAME,
    alternateName: "rightproperty365.com",
    url: absoluteUrl("/"),
    publisher: { "@id": absoluteUrl("/#organization") },
  };
}

const squareMetres = (value: number) => ({ "@type": "QuantitativeValue", value, unitCode: "MTK" });

/**
 * The property itself. schema.org accommodation types are used only for
 * listings with a bedroom count (homes); everything else is a Place, because
 * `floorSize` and room counts are not valid on other types.
 */
function propertyJsonLd(listing: Listing): JsonLd {
  const locality = joinPlaces([listing.suburb?.label, listing.city?.label]);
  const address = {
    "@type": "PostalAddress",
    ...(locality && { addressLocality: locality }),
    ...(listing.region?.label && { addressRegion: listing.region.label }),
    addressCountry: listing.country?.code ?? listing.market_code,
  };
  // Coordinates only for an exact pin: an approximate one is an area, not where the property is.
  const location = listing.location;
  const geo =
    location?.precision === "EXACT"
      ? { geo: { "@type": "GeoCoordinates", latitude: location.latitude, longitude: location.longitude } }
      : {};
  const base = { name: listing.title, description: listing.description, address, ...geo };

  if (listing.bedrooms !== null) {
    return {
      // schema.org has a type for apartments; other homes are House.
      "@type": listing.property_type.code === "apartment" ? "Apartment" : "House",
      ...base,
      numberOfBedrooms: listing.bedrooms,
      ...(listing.bathrooms !== null && { numberOfBathroomsTotal: listing.bathrooms }),
      ...(listing.floor_area !== null && { floorSize: squareMetres(listing.floor_area) }),
      amenityFeature: listing.features.map((feature) => ({
        "@type": "LocationFeatureSpecification",
        name: feature.label,
        value: true,
      })),
    };
  }

  const sizes = [
    listing.floor_area !== null && { name: "Floor size", value: listing.floor_area },
    listing.land_area !== null && { name: "Land size", value: listing.land_area },
  ].filter((size): size is { name: string; value: number } => Boolean(size));

  return {
    "@type": "Place",
    ...base,
    additionalProperty: sizes.map((size) => ({ "@type": "PropertyValue", ...size, unitCode: "MTK" })),
  };
}

function offerJsonLd(listing: Listing): JsonLd {
  const price = Number(listing.price.amount);
  // A price per month or per night is a lease; a price with no period is a sale.
  const isRental = listing.price_period !== null;
  const perNight = listing.price_period === "night";
  const { agency, agent, display } = listing.advertiser;
  return {
    "@type": "Offer",
    url: absoluteUrl(listingPath(listing)),
    businessFunction: `http://purl.org/goodrelations/v1#${isRental ? "LeaseOut" : "Sell"}`,
    availability: "https://schema.org/InStock",
    validThrough: listing.expires_at,
    ...(isRental
      ? {
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price,
            priceCurrency: listing.price.currency,
            // UN/CEFACT common codes: MON is a month, DAY a day.
            unitCode: perNight ? "DAY" : "MON",
            unitText: perNight ? "night" : "month",
          },
        }
      : { price, priceCurrency: listing.price.currency }),
    // Who offers it: the agency or company (with its logo and its agent), or the owner by name.
    offeredBy: {
      "@type": listing.advertiser.type === "agency" ? "RealEstateAgent" : "Person",
      name: display?.name ?? listing.advertiser.name,
      ...(agency && { url: absoluteUrl(profilePath(agency)) }),
      ...(display?.logo && { logo: logoUrl(display.logo) }),
      ...(agent && {
        employee: { "@type": "Person", name: agent.name, url: absoluteUrl(profilePath(agent)) },
      }),
    },
  };
}

export function listingJsonLd(listing: Listing): JsonLd {
  const url = absoluteUrl(listingPath(listing));
  const cover = coverPhoto(listing.photos);
  return {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    "@id": url,
    url,
    name: listingSeoTitle(listing),
    description: listing.summary,
    datePosted: listing.published_at,
    ...(cover && { image: [absoluteUrl(cover.url)] }),
    isPartOf: { "@id": absoluteUrl("/#website") },
    breadcrumb: breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Listings", path: "/listings" },
      { name: listing.deal.label, path: listingsPath({ deal: listing.deal.code }) },
      { name: listing.title, path: listingPath(listing) },
    ]),
    mainEntity: propertyJsonLd(listing),
    offers: offerJsonLd(listing),
  };
}

export function listingsCollectionJsonLd(
  search: ListingsSearch,
  results: Listing[],
  total: number,
  { sets, countries = [] }: SearchContext,
): JsonLd {
  const { deal, category, country, region, city } = search.filters;
  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Listings", path: "/listings" },
  ];
  const dealLabel = labelOf(sets.deal_types, deal);
  const categoryLabel = labelOf(sets.property_categories, category);
  const countryName = countries.find((item) => item.code === country)?.name;
  const regionLabel = labelOf(sets.regions, region);
  const cityLabel = labelOf(sets.cities, city);
  if (dealLabel) crumbs.push({ name: dealLabel, path: listingsPath({ deal }) });
  if (categoryLabel) crumbs.push({ name: categoryLabel, path: listingsPath({ deal, category }) });
  if (countryName) crumbs.push({ name: countryName, path: listingsPath({ deal, country }) });
  if (regionLabel) crumbs.push({ name: regionLabel, path: listingsPath({ deal, region }) });
  if (cityLabel) crumbs.push({ name: cityLabel, path: listingsPath({ deal, city }) });

  const offset = (search.page - 1) * LISTINGS_PAGE_SIZE;
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    url: absoluteUrl(search.canonicalPath),
    name: search.title,
    isPartOf: { "@id": absoluteUrl("/#website") },
    breadcrumb: breadcrumbJsonLd(crumbs),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: total,
      itemListElement: results.map((listing, index) => ({
        "@type": "ListItem",
        position: offset + index + 1,
        url: absoluteUrl(listingPath(listing)),
        name: listing.title,
      })),
    },
  };
}

// ---- Directory profiles ----------------------------------------------------

export function directoryCrumbs(kind: DirectoryKindInfo, profile?: DirectoryProfile): Crumb[] {
  const crumbs: Crumb[] = [
    { name: "Home", path: "/" },
    { name: "Professionals", path: "/directory" },
    { name: kind.label, path: directoryKindPath(kind.code) },
  ];
  if (profile) crumbs.push({ name: profile.name, path: profilePath(profile) });
  return crumbs;
}

/**
 * The schema.org type of a profile's main entity, by directory kind code.
 * These kinds are baseline directory kinds in the API contract, and the choice
 * of type is the only thing keyed on them. A kind that is not listed (and any
 * kind added later) is an Organization.
 */
const profileEntityTypes: Record<string, string> = {
  agencies: "RealEstateAgent",
  agents: "Person",
  // A law practice. LegalService is a LocalBusiness, so it takes an address.
  solicitors: "LegalService",
};
const DEFAULT_ENTITY_TYPE = "Organization";

export const profileEntityType = (kindCode: string) => profileEntityTypes[kindCode] ?? DEFAULT_ENTITY_TYPE;

/**
 * `rating`: the published reviews' count and average (API 0.36.4). An
 * `AggregateRating` is added only with at least one published review, and
 * only to a business: schema.org gives a `Person` no rating.
 */
export function profileJsonLd(profile: DirectoryProfile, kind: DirectoryKindInfo, rating?: RatingSummary | null): JsonLd {
  const url = absoluteUrl(profilePath(profile));
  const aggregateRating = profileEntityType(profile.kind) === "Person" ? null : aggregateRatingJsonLd(rating);
  const common = {
    "@id": url,
    url,
    name: profile.name,
    description: profile.description,
    // schema.org: `logo` belongs to an organisation, `image` to anything.
    ...(profile.logo && { [profileEntityType(profile.kind) === "Person" ? "image" : "logo"]: logoUrl(profile.logo) }),
    areaServed: profile.areas.map((name) => ({ "@type": "Place", name })),
  };

  const type = profileEntityType(profile.kind);
  const entity =
    type === "Person"
      ? {
          "@type": type,
          ...common,
          jobTitle: profile.specialism?.label || profile.role,
          ...(profile.agency && {
            worksFor: {
              "@type": "RealEstateAgent",
              name: profile.agency.name,
              url: absoluteUrl(profilePath(profile.agency)),
            },
          }),
        }
      : {
        "@type": type,
        ...common,
        address: {
          "@type": "PostalAddress",
          ...(profile.city?.label && { addressLocality: profile.city.label }),
          ...(profile.region?.label && { addressRegion: profile.region.label }),
          // The profile's own country, when the API gives one. None is assumed.
          ...(profile.country && { addressCountry: profile.country.code }),
        },
        ...(profile.since && { foundingDate: String(profile.since) }),
        ...(aggregateRating && { aggregateRating }),
      };

  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    url,
    name: profile.name,
    isPartOf: { "@id": absoluteUrl("/#website") },
    breadcrumb: breadcrumbJsonLd(directoryCrumbs(kind, profile)),
    mainEntity: entity,
  };
}

export function directoryJsonLd(kind: DirectoryKindInfo, entries: DirectoryProfile[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    url: absoluteUrl(directoryKindPath(kind.code)),
    name: kind.label,
    isPartOf: { "@id": absoluteUrl("/#website") },
    breadcrumb: breadcrumbJsonLd(directoryCrumbs(kind)),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: entries.length,
      itemListElement: entries.map((profile, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(profilePath(profile)),
        name: profile.name,
      })),
    },
  };
}
