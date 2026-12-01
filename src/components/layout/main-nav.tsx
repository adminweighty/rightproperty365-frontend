"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { isUnder, portalFor, type Portal } from "@/components/layout/admin-nav-items";
import { useAdminView } from "@/components/layout/admin-view";
import type { NavItem } from "@/components/layout/nav-items";
import { cn } from "@/lib/cn";

const linkClass = "rounded-md px-3 py-2 text-sm font-semibold text-ink transition-colors hover:text-primary-ink";
const panelItem = "flex min-h-11 w-full items-center rounded-sm px-3 text-left text-sm text-ink hover:bg-sunken focus-visible:bg-sunken";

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

function PortalNav({ portal }: { portal: Portal }) {
  const { groups, home } = portal;
  const pathname = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const container = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !container.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <ul ref={container} className="flex items-center">
      <li className="mr-1">
        <span className="rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-ink">{portal.badge}</span>
      </li>
      <li>
        <Link href={home} aria-current={pathname === home ? "page" : undefined} className={cn(linkClass, "px-2 xl:px-2.5")}>
          <span className={cn("link-sweep pb-1.5", pathname === home && "text-primary-ink")}>Dashboard</span>
        </Link>
      </li>
      {groups.map((group) => {
        const id = `portal-nav-${group.label.toLowerCase()}`;
        const here = group.items.some((item) => isUnder(pathname, item.href));
        const isOpen = open === group.label;
        return (
          <li key={group.label} className="relative">
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={id}
              onClick={() => setOpen(isOpen ? null : group.label)}
              className={cn(linkClass, "flex items-center gap-1 px-2 xl:px-2.5", here && "text-primary-ink")}
            >
              {group.label}
              <ChevronDown className={cn("size-4 transition-transform duration-150", isOpen && "rotate-180")} aria-hidden="true" />
            </button>
            {isOpen && (
              <ul id={id} className="absolute left-0 top-full z-50 mt-2 w-60 rounded-md border border-line bg-surface p-1 shadow-lg">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={isUnder(pathname, item.href) ? "page" : undefined}
                      className={cn(panelItem, isUnder(pathname, item.href) && "font-semibold text-primary-ink")}
                      onClick={() => setOpen(null)}
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The inline navigation from `lg` (a portal's from `xl`: it has more menus than fit sooner). Visitors and customers get the public
 * menus (Buy, Rent, …). A signed-in administrator gets the administrator
 * portal's menus instead, and a professional (agent, agency, manager, host,
 * developer, owner who advertises) the professional portal's, grouped, until
 * they turn the view switch off. The server always renders the public menus;
 * a portal's are drawn in the browser once the session is known.
 */
export function MainNav({ items }: { items: NavItem[] }) {
  const portal = usePortalNav();
  return (
    <nav aria-label={portal ? (portal.kind === "admin" ? "Administration" : "Your portal") : "Main"} className={cn("ml-2 hidden", portal ? "xl:block" : "lg:block")}>
      {portal ? (
        <PortalNav portal={portal} />
      ) : (
        <ul className="flex items-center">
          {items.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className={linkClass}>
                <span className="link-sweep pb-1.5">{item.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
