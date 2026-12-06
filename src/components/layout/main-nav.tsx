"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { portalFor, type Portal } from "@/components/layout/admin-nav-items";
import { useAdminView } from "@/components/layout/admin-view";
import type { NavItem } from "@/components/layout/nav-items";
import { NavLocationWatcher, type NavLocation } from "@/components/layout/nav-location";
import { setNavOverflow } from "@/components/layout/nav-overflow";
import { activeNavHref } from "@/lib/nav-active";

// From `xl` the items are set a little smaller and closer, so that all of them fit on the bar's one line.
const linkClass =
  "whitespace-nowrap rounded-md px-2.5 py-2 text-sm font-semibold text-ink transition-colors hover:text-primary-ink aria-[current=page]:text-primary-ink xl:px-1.5 xl:text-[0.8125rem]";

/** The portal this person has (administrator or professional), whichever view is chosen; null for visitors and customers. */
export function usePortal(): Portal | null {
  const { status, user, isAdmin } = useAuth();
  return status === "authenticated" ? portalFor(user, isAdmin) : null;
}

/** The portal whose menus replace the public ones, or null when the public menus apply (no portal, or its view switched off). */
export function usePortalNav(): Portal | null {
  const portal = usePortal();
  const view = useAdminView();
  return portal && view === "admin" ? portal : null;
}

/**
 * The inline navigation from `lg`. Visitors and customers get the public
 * menus (Buy, Rent, …). In a portal (an administrator's, or a
 * professional's) the menus are in the left side navigation instead
 * (`PortalShell`), so the bar only names the portal. The server always
 * renders the public menus; a portal's are drawn in the browser once the
 * session is known.
 *
 * The list is one line high and wraps: an item that does not fit goes to a
 * second line that is cut off, so the bar never overflows and never squeezes
 * its labels, whatever the width. Items are in order of importance, so the
 * least important go first. Once the page is interactive the cut-off items
 * are taken out of the tab order and listed under "More" beside the bar
 * (`SiteMenu`), which is hidden where everything fits (`data-nav-fits` on
 * `<html>`). The phone's menu button is never shown from `lg`.
 *
 * The item for the page being shown is marked (`aria-current`, the brand
 * colour and a lasting underline) and stays marked while that page, or a page
 * under it, is open.
 */
export function MainNav({ items }: { items: NavItem[] }) {
  const portal = usePortalNav();
  const list = useRef<HTMLUListElement>(null);
  const [location, setLocation] = useState<NavLocation | null>(null);
  const active = location ? activeNavHref(items, location.pathname, location.search) : null;

  useEffect(() => {
    const node = list.current;
    if (!node) return;
    const measure = () => {
      const rows = [...node.children] as HTMLElement[];
      const top = rows[0]?.offsetTop ?? 0;
      const cut: string[] = [];
      rows.forEach((row, index) => {
        const hidden = row.offsetTop > top;
        row.inert = hidden;
        if (hidden && items[index]) cut.push(items[index].href);
      });
      // Not shown at all (below `lg`): the menu button is the navigation.
      const shown = node.offsetParent !== null;
      document.documentElement.toggleAttribute("data-nav-fits", shown && cut.length === 0);
      // The "More" menu lists the items that were cut off.
      setNavOverflow(shown ? cut : []);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.documentElement.removeAttribute("data-nav-fits");
      setNavOverflow([]);
    };
  }, [portal, items]);

  if (portal) {
    return (
      <p data-portal-bar className="ml-2 hidden lg:block">
        <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-ink">
          {portal.kind === "admin" ? "Administrator portal" : "Professional portal"}
        </span>
      </p>
    );
  }
  return (
    <nav aria-label="Main" className="ml-2 hidden min-w-0 flex-1 lg:block xl:ml-0">
      <NavLocationWatcher onChange={setLocation} />
      <ul ref={list} className="flex h-16 flex-wrap content-start overflow-hidden">
        {items.map((item) => (
          <li key={item.href} className="flex h-16 shrink-0 items-center">
            <Link href={item.href} aria-current={item.href === active ? "page" : undefined} className={linkClass}>
              <span className="link-sweep pb-1.5">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
