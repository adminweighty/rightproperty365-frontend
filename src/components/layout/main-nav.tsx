"use client";

import Link from "next/link";
import { useAuth } from "@/components/auth/auth-provider";
import { portalFor, type Portal } from "@/components/layout/admin-nav-items";
import { useAdminView } from "@/components/layout/admin-view";
import type { NavItem } from "@/components/layout/nav-items";

const linkClass = "rounded-md px-3 py-2 text-sm font-semibold text-ink transition-colors hover:text-primary-ink";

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
 */
export function MainNav({ items }: { items: NavItem[] }) {
  const portal = usePortalNav();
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
    <nav aria-label="Main" className="ml-2 hidden lg:block">
      <ul className="flex items-center">
        {items.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className={linkClass}>
              <span className="link-sweep pb-1.5">{item.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
