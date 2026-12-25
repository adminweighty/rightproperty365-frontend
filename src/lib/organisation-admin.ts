/*
 * Pure helpers for the administrators' organisation screens (API 0.72.0).
 * No imports, so `npm test` can load this file directly.
 */

export const ORGANISATIONS_PAGE_SIZE = 20;

export type OrganisationQueryInput = { q?: string; status?: string; kind?: string; market?: string; page?: number };

/** The query string for the list: empty filters are left out. */
export function organisationQuery({ page = 1, ...filters }: OrganisationQueryInput): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, value);
  }
  params.set("page", String(page));
  params.set("page_size", String(ORGANISATIONS_PAGE_SIZE));
  return `?${params.toString()}`;
}

/** What a suspension means, for the confirmation: what leaves public view now. */
export function suspensionEffect(organisation: { live_listings: number; public_profiles: number }): string {
  const listings = organisation.live_listings === 1 ? "1 listing" : `${organisation.live_listings} listings`;
  const profiles = organisation.public_profiles === 1 ? "1 directory profile" : `${organisation.public_profiles} directory profiles`;
  return `${listings} and ${profiles} leave public view at once. Nothing is deleted, and its people can still sign in.`;
}

const REASON_MIN = 3;
export const ORGANISATION_REASON_MAX = 1000;

/** The problem with a suspension reason, or undefined when it is fine. */
export function suspensionReasonProblem(reason: string): string | undefined {
  const length = Array.from(reason.trim()).length;
  if (length === 0) return "Write the reason for the suspension.";
  if (length < REASON_MIN) return `Use at least ${REASON_MIN} characters.`;
  if (length > ORGANISATION_REASON_MAX) return `Use ${ORGANISATION_REASON_MAX} characters or fewer.`;
  return undefined;
}
