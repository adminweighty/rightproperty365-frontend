"use client";

import { usePathname } from "next/navigation";
import { assistedAccountOf, listingsHref } from "@/lib/listing-scope";

/**
 * Whose listings the open listing screen works on: the signed-in person's
 * own, or an account's that an administrator is helping (lib/listing-scope).
 * `href("/new")` is the matching page of the listing screens.
 */
export function useListingScope() {
  const account = assistedAccountOf(usePathname());
  return { account, assisted: account !== null, href: (suffix = "") => listingsHref(account, suffix) };
}
