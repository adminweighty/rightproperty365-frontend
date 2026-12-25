/**
 * Whose listings a listing screen is working on.
 *
 * The same screens serve two people: somebody managing their own listings
 * (`/agent/listings`, API `/v1/me/listings`), and an administrator managing
 * them for an account that needs help (`/admin/assisted-listings/<account>`,
 * API `/v1/admin/assisted/<account>/listings`, new in API 0.69.0). Which one
 * it is comes from the address of the page, so nothing has to be remembered
 * between pages and a request can never be sent for the wrong account.
 */

const ASSISTED = /^\/admin\/assisted-listings\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/|$)/i;

export const ASSISTED_LISTINGS_PATH = "/admin/assisted-listings";

/** The account an administrator is helping, from the page's address; null on every other page. */
export function assistedAccountOf(pathname: string | null | undefined): string | null {
  return pathname ? (ASSISTED.exec(pathname)?.[1] ?? null) : null;
}

function currentAccount(): string | null {
  return typeof window === "undefined" ? null : assistedAccountOf(window.location.pathname);
}

/** The API path the listing operations start with, for the page that is open. */
export function listingsApiBase(account: string | null = currentAccount()): string {
  return account ? `/v1/admin/assisted/${account}/listings` : "/v1/me/listings";
}

/** The API path the photo upload intents start with, for the page that is open. */
export function uploadIntentsApiBase(account: string | null = currentAccount()): string {
  return account ? `/v1/admin/assisted/${account}/upload-intents` : "/v1/media/upload-intents";
}

/** Where the listing screens live on the site: `listingsHref(account, "/new")`. */
export function listingsHref(account: string | null, suffix = ""): string {
  return `${account ? `${ASSISTED_LISTINGS_PATH}/${account}` : "/agent/listings"}${suffix}`;
}
