import Link from "next/link";
import { Fragment } from "react";
import { AppLinks } from "@/components/layout/app-links";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { Logo } from "@/components/layout/logo";
import type { NavItem } from "@/components/layout/nav-items";
import { RENTALS_LABEL, RENTALS_PATH, VENUES_PATH, directoryKindPath } from "@/lib/tradesmen";
import { Stagger } from "@/components/motion/stagger";
import { Container, containerClass } from "@/components/ui/container";
import { getDirectoryKinds } from "@/lib/api/server/directory";
import { load } from "@/lib/api/server/load";
import { getListingCountries } from "@/lib/api/server/reference";
import { listingsPath } from "@/lib/seo";
import { legalDocuments } from "@/lib/legal";
import { ApiBoundary } from "@/components/api-boundary";

const columns: { title: string; links: NavItem[] }[] = [
  {
    title: "Property",
    links: [
      { href: "/listings?deal=sale", label: "Property for sale" },
      { href: RENTALS_PATH, label: RENTALS_LABEL },
      { href: VENUES_PATH, label: "Venues" },
      { href: "/listings?category=commercial", label: "Commercial property" },
      { href: "/listings?category=land", label: "Land and stands" },
      { href: "/developments", label: "New developments" },
      { href: "/listings", label: "All listings" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/sign-in", label: "Sign in" },
      { href: "/register", label: "Create an account" },
      { href: "/account/tradesman-listing", label: "List my services" },
    ],
  },
];

const directoryHome: NavItem = { href: "/directory", label: "All professionals" };
const allListings: NavItem = { href: "/listings", label: "All countries" };

/** The footer names the countries with the most listings; the search offers them all. */
const COUNTRY_LIMIT = 6;

const headingClass = "font-sans text-sm font-semibold tracking-normal text-ink";
const linkClass = "flex min-h-11 items-center text-sm text-muted hover:text-primary-ink hover:underline md:min-h-9";

function LinkList({ links }: { links: NavItem[] }) {
  return (
    <ul className="mt-2">
      {links.map((item) => (
        <li key={item.href}>
          <Link href={item.href} className={linkClass}>
            {item.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * The countries that have listings, most listings first, each linked to its
 * result page (docs/seo.md: a country page is indexable). The API knows every
 * country; only these few have anything to show. If they cannot be loaded,
 * the link to every listing is enough.
 */
async function CountryLinks() {
  const loaded = await load(getListingCountries);
  const countries = loaded.ok ? loaded.data.slice(0, COUNTRY_LIMIT) : [];
  return (
    <LinkList
      links={[...countries.map(({ code, name }) => ({ href: listingsPath({ country: code }), label: name })), allListings]}
    />
  );
}

/**
 * Every directory the API lists (Real Estate Agencies, Independent Agents,
 * Solicitors, ...), so a new directory appears here without a change to the
 * app. The service providers' directory is the Tradesmen page. If they cannot be loaded, the link to the directory hub is enough.
 */
async function DirectoryLinks() {
  const loaded = await load(getDirectoryKinds);
  const kinds = loaded.ok ? loaded.data : [];
  return (
    <LinkList
      links={[...kinds.map((kind) => ({ href: directoryKindPath(kind.code), label: kind.label })), directoryHome]}
    />
  );
}

/** Light, multi-column footer: brand line, three link columns (the directories from the API), the countries that have listings, a row with the app-store links, and a row with the FAQ and the legal links. */
export function SiteFooter() {
  return (
    <footer data-site-footer className="mt-20 border-t border-line bg-soft md:mt-24">
      {/* The columns come in one after another when the footer is reached. */}
      <Stagger className={`${containerClass} grid gap-x-8 gap-y-10 py-12 sm:grid-cols-2 md:py-16 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1fr]`}>
        <div className="max-w-sm sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-muted">
            Verified property listings, with every enquiry tracked from the moment you send it to
            the moment the agent replies.
          </p>
        </div>

        {columns.map((column, index) => (
          <Fragment key={column.title}>
            <nav aria-label={column.title}>
              <h2 className={headingClass}>{column.title}</h2>
              <LinkList links={column.links} />
            </nav>
            {/* The "Professionals" column (the directories) sits between "Property" and "Account". */}
            {index === 0 && (
              <nav aria-label="Professionals">
                <h2 className={headingClass}>Professionals</h2>
                <ApiBoundary fallback={<LinkList links={[directoryHome]} />}>
                  <DirectoryLinks />
                </ApiBoundary>
              </nav>
            )}
          </Fragment>
        ))}

        <nav aria-label="Countries with listings">
          <h2 className={headingClass}>Countries with listings</h2>
          <ApiBoundary fallback={<LinkList links={[allListings]} />}>
            <CountryLinks />
          </ApiBoundary>
        </nav>
      </Stagger>
      {/* A row of its own, so the three store buttons sit side by side on wider screens. */}
      <div className="border-t border-line">
        <Container className="py-6">
          <h2 className={headingClass}>Get the app</h2>
          <AppLinks className="mt-3" />
        </Container>
      </div>
      <div className="border-t border-line">
        <Container className="py-3">
          {/* Drawn only when the API lists more than one language (BR-020). */}
          <ApiBoundary fallback={null}>
            <LanguageSwitch />
          </ApiBoundary>
          <nav aria-label="Help and legal">
            <ul className="flex flex-col gap-x-6 sm:flex-row sm:flex-wrap">
              <li>
                <Link href="/faq" className={linkClass}>
                  Frequently asked questions
                </Link>
              </li>
              <li>
                <Link href="/pricing" className={linkClass}>
                  Listing packages and prices
                </Link>
              </li>
              {legalDocuments.map((document) => (
                <Fragment key={document.key}>
                  <li>
                    <Link href={document.path} className={linkClass}>
                      {document.title}
                    </Link>
                  </li>
                  {/* What the listing figures mean sits beside the Privacy Policy, which describes what is collected for them. */}
                  {document.key === "privacyPolicy" && (
                    <>
                      <li>
                        <Link href="/analytics-definitions" className={linkClass}>
                          How we count views
                        </Link>
                      </li>
                      {/* The visitor's own choice about that counting (API 0.80.0). */}
                      <li>
                        <Link href="/analytics-choice" className={linkClass}>
                          Counting my visits
                        </Link>
                      </li>
                    </>
                  )}
                </Fragment>
              ))}
            </ul>
          </nav>
        </Container>
      </div>
      <div className="border-t border-line">
        <Container className="flex flex-col gap-2 py-5 text-sm text-subtle sm:flex-row sm:justify-between">
          <p>© 2026 RightProperty365. All rights reserved.</p>
          <p>Development build. Listings shown are sample data.</p>
        </Container>
      </div>
    </footer>
  );
}
