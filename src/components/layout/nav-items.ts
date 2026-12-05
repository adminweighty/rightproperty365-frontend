import { RENTALS_LABEL, RENTALS_PATH, TRADESMEN_PATH, VENUES_PATH } from "@/lib/tradesmen";

/**
 * The main navigation, shared by the header and the menu panel. Written in
 * the app: it is site structure, not reference data.
 *
 * The order is the order of importance: the header shows as many as fit on
 * one line, from the first, and the menu button always has them all. Each
 * item is its own page: no two lead to the same place.
 */
export type NavItem = { href: string; label: string };

export const navItems: NavItem[] = [
  { href: "/listings?deal=sale", label: "Buy" },
  // Long-term rentals and short-lets together; the stored deal is still `rent`.
  { href: RENTALS_PATH, label: RENTALS_LABEL },
  // Spaces hired by the hour: their own page, not a kind of rental.
  { href: VENUES_PATH, label: "Venues" },
  { href: TRADESMEN_PATH, label: "Tradesmen" },
  { href: "/directory/hosts", label: "Hosts" },
  // "Professionals" is the name people see for what the code and the addresses call the directory:
  // agencies, agents, property managers, developers and solicitors are all found from it.
  { href: "/directory", label: "Professionals" },
  { href: "/listings?category=commercial", label: "Commercial" },
  { href: "/listings?category=land", label: "Land" },
];

/** Where professionals learn what an account gives them and register. */
export const professionalsLink: NavItem = { href: "/#for-professionals", label: "For professionals" };
