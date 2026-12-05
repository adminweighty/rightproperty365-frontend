/**
 * The Tradesmen directory, Venues and the kinds of rental (API 0.68.0) as
 * pure functions and types: addresses, wording and the checks the opt-in form
 * makes before it asks the API.
 *
 * This file must stay free of imports and of TypeScript-only syntax that is
 * not erasable: Node runs it directly for the tests
 * (scripts/tradesmen.test.mjs).
 */

// ---- Kinds of rental -------------------------------------------------------

/** A listing's `rental_kind`: null for a sale. */
export type RentalKind = "long" | "short" | "venue";

/** The section's name, wherever "Rent" used to be written. The stored deal code is still `rent`. */
export const RENTALS_LABEL = "Rentals & Short-Lets";
/** The section's address: every rental that is not a venue. */
export const RENTALS_PATH = "/listings?deal=rent";
export const VENUES_PATH = "/venues";
export const TRADESMEN_PATH = "/tradesmen";

const RENTAL_LABELS: Record<RentalKind, string> = {
  long: "Long-term rental",
  short: "Short-let",
  venue: "Venue",
};

/** What a card says a rental is: "Long-term rental", "Short-let" or "Venue". Null for a sale or an older API. */
export function rentalKindLabel(kind: string | null | undefined): string | null {
  return kind === "long" || kind === "short" || kind === "venue" ? RENTAL_LABELS[kind] : null;
}

/** The tabs of the Rentals & Short-Lets page. `let` is both kinds together: every rental that is not a venue. */
export const RENTAL_TABS: { rental: "let" | "long" | "short"; label: string; note: string }[] = [
  { rental: "let", label: "All", note: "Long-term rentals and short-lets together" },
  { rental: "long", label: "Long-term rentals", note: "Let by the month or longer" },
  { rental: "short", label: "Short-lets", note: "Let by the night" },
];

// ---- Directory addresses ---------------------------------------------------

/** The directory kind whose public list is the Tradesmen page. */
export const TRADESMEN_KIND = "service-providers";

/** Where the list of one directory kind lives: the Tradesmen page for the service providers, else its directory. */
export function directoryKindPath(kind: string): string {
  return kind === TRADESMEN_KIND ? TRADESMEN_PATH : `/directory/${kind}`;
}

export type TradesmenFilters = {
  category?: string;
  service?: string;
  q?: string;
  country?: string;
  region?: string;
};

const TRADESMEN_PARAMS = ["category", "service", "q", "country", "region"] as const;

/** /tradesmen with the given filters, always in the same order, empty values left out. */
export function tradesmenPath(filters: TradesmenFilters = {}, page = 1): string {
  const query = new URLSearchParams();
  for (const key of TRADESMEN_PARAMS) {
    const value = filters[key];
    if (value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `${TRADESMEN_PATH}?${text}` : TRADESMEN_PATH;
}

export type ServiceCategory = {
  code: string;
  label: string;
  description: string;
  count: number;
  services: { code: string; label: string; count: number }[];
};

/**
 * The filters of an address checked against the catalogue: a category or a
 * service that is not offered is dropped, and a service names its category,
 * so "plumbing" alone still shows under "Plumbing Services".
 */
export function readTradesmenFilters(
  raw: { category?: string; service?: string; q?: string; country?: string; region?: string },
  categories: readonly ServiceCategory[],
): TradesmenFilters {
  const service = raw.service?.trim() || undefined;
  const owner = service ? categories.find((category) => category.services.some((item) => item.code === service)) : undefined;
  const wanted = raw.category?.trim() || undefined;
  const category = owner?.code ?? categories.find((item) => item.code === wanted)?.code;
  return {
    category,
    service: owner ? service : undefined,
    q: raw.q?.trim().slice(0, 100) || undefined,
    country: raw.country?.trim().toUpperCase() || undefined,
    region: raw.region?.trim() || undefined,
  };
}

/** "Plumbing in Harare, Zimbabwe", "Electrical Services", "Tradesmen". */
export function tradesmenHeading(
  filters: TradesmenFilters,
  categories: readonly ServiceCategory[],
  place?: string | null,
): string {
  const category = categories.find((item) => item.code === filters.category);
  const service = category?.services.find((item) => item.code === filters.service);
  const what = service?.label ?? category?.label ?? "Tradesmen";
  return place ? `${what} in ${place}` : what;
}

// ---- Listing your services -------------------------------------------------

/** Account roles that only look for property: they cannot list services. */
export const SEEKER_ROLES = ["CONSUMER", "TENANT"];

/** True when at least one of the account's roles may list services (whether or not it is verified yet). */
export function mayListServices(roles: readonly string[] | null | undefined): boolean {
  return (roles ?? []).some((role) => !SEEKER_ROLES.includes(role));
}

export type TradesmanReason = "SEEKER_ONLY" | "ROLE_NOT_VERIFIED";

/** Why the directory is closed to this account, in words. Null when it is open. */
export function ineligibleMessage(reason: string | null | undefined): { title: string; body: string } | null {
  if (reason === "SEEKER_ONLY") {
    return {
      title: "This is for people who offer a service",
      body: "Your account is for finding property. To list services, add a professional or owner role to your account first.",
    };
  }
  if (reason === "ROLE_NOT_VERIFIED") {
    return {
      title: "Your role is still being verified",
      body: "You can list your services as soon as we have verified your role. We will email you when that is done.",
    };
  }
  return null;
}

export type BusinessInput = {
  name: string;
  description: string;
  country: string;
  city: string;
  city_name: string;
  region_name: string;
};

export type BusinessLimits = { name: number; description: number };
export type BusinessErrors = Partial<Record<"name" | "description" | "country" | "city" | "city_name", string>>;

/**
 * The checks made before the business details are sent. `hasCityList` says
 * whether the chosen country has a list of cities to choose from; where it
 * has none, the town is typed.
 */
export function businessProblems(input: BusinessInput, limits: BusinessLimits, hasCityList: boolean): BusinessErrors {
  const errors: BusinessErrors = {};
  const name = input.name.trim();
  const description = input.description.trim();
  if (!name) errors.name = "Enter the name your business trades under.";
  else if (name.length > limits.name) errors.name = `Use at most ${limits.name} characters.`;
  if (!description) errors.description = "Say what you do, in a sentence or two.";
  else if (description.length > limits.description) errors.description = `Use at most ${limits.description} characters.`;
  if (!input.country) errors.country = "Choose the country you work in.";
  else if (hasCityList) {
    if (!input.city) errors.city = "Choose your city or town.";
  } else if (!input.city_name.trim()) errors.city_name = "Enter your city or town.";
  return errors;
}

/** The API's field names for the business details, as the form's. */
export function businessFieldErrors(fields: Record<string, string> | undefined): BusinessErrors {
  const out: BusinessErrors = {};
  if (!fields) return out;
  const map: Record<string, keyof BusinessErrors> = {
    "business.name": "name",
    "business.description": "description",
    "business.country": "country",
    "business.city": "city",
    "business.city_name": "city_name",
  };
  for (const [key, message] of Object.entries(fields)) {
    const field = map[key];
    if (field) out[field] = sentence(message);
  }
  return out;
}

/** "is required" becomes "Is required.": the API's field messages are fragments. */
export function sentence(message: string): string {
  const text = message.trim();
  if (!text) return text;
  const upper = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(upper) ? upper : `${upper}.`;
}
