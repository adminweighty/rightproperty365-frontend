"use client";

import { ChevronDown, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { AdminViewSwitch } from "@/components/layout/admin-view-switch";
import { usePortalNav } from "@/components/layout/main-nav";
import type { NavItem } from "@/components/layout/nav-items";
import { NavLocationWatcher, type NavLocation } from "@/components/layout/nav-location";
import { useNavOverflow } from "@/components/layout/nav-overflow";
import { activeNavHref } from "@/lib/nav-active";
import { ButtonLink } from "@/components/ui/button";

type Props = {
  items: NavItem[];
  /** Links shown under the main list, e.g. the route for professionals. */
  secondary?: NavItem[];
};

const linkClass =
  "flex min-h-12 items-center rounded-md px-3 text-base font-semibold text-ink hover:bg-sunken hover:text-primary-ink aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary-ink";

/**
 * The whole navigation behind a menu button (the "hamburger") that opens a
 * panel under the header: the only navigation below `lg`. The hamburger is
 * for phones and tablets only. From `lg` the same control is a small "More"
 * menu that lists just the items the bar had no room for, and it is not there
 * at all where everything fits. It is a native `<details>`, so it opens and closes without
 * JavaScript. With JavaScript, focus moves to the first link when it opens,
 * Escape closes it and returns focus to the button, and it closes when a link
 * is followed, on a click outside, and when focus leaves it.
 *
 * A signed-in administrator gets the administrator portal's pages, grouped,
 * and the "Admin view" switch that brings the public menus back.
 *
 * For a signed-out visitor it ends with "Sign in" and "Sign up", because the
 * bar has no room for "Sign up" on phones.
 */
export function SiteMenu({ items, secondary = [] }: Props) {
  const details = useRef<HTMLDetailsElement>(null);
  const button = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const { status } = useAuth();
  const portal = usePortalNav();
  const admin = portal?.groups ?? null;
  const [location, setLocation] = useState<NavLocation | null>(null);
  // From `lg` the panel lists only what the bar cut off; below it, everything.
  const overflow = useNavOverflow();
  const onlyOverflow = (href: string) => (overflow.includes(href) ? undefined : "lg:hidden");
  // The page being shown, among the links this panel is showing.
  const shown: NavItem[] = portal && admin
    ? [{ href: portal.home, label: "Dashboard" }, ...admin.flatMap((group) => group.items)]
    : [...items, ...secondary];
  const active = location ? activeNavHref(shown, location.pathname, location.search) : null;
  const current = (href: string) => (href === active ? ("page" as const) : undefined);

  useEffect(() => {
    if (!open) return;
    const close = () => {
      if (details.current) details.current.open = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      close();
      button.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!details.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <details
      ref={details}
      // A portal has its menus in the side navigation from `lg`. The public bar shows as many
      // items as fit there, so the button stays until everything fits (`data-nav-fits`, set by `MainNav`).
      className={portal ? "group lg:hidden" : "group lg:[html[data-nav-fits]_&]:hidden"}
      onToggle={(event) => {
        const isOpen = event.currentTarget.open;
        setOpen(isOpen);
        // The first link that is shown (from `lg` some are not).
        if (isOpen) [...(panel.current?.querySelectorAll("a") ?? [])].find((link) => link.offsetParent !== null)?.focus();
      }}
      onBlur={(event) => {
        // Tabbing past the last link leaves the menu, so close it.
        const next = event.relatedTarget;
        if (next instanceof Node && !event.currentTarget.contains(next)) event.currentTarget.open = false;
      }}
    >
      <summary
        ref={button}
        aria-expanded={open}
        aria-controls="site-menu"
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-md border border-line-strong bg-surface text-ink transition-colors hover:bg-sunken lg:h-10 lg:w-auto lg:gap-1 lg:border-0 lg:px-2.5 lg:text-sm lg:font-semibold lg:hover:bg-transparent lg:hover:text-primary-ink [&::-webkit-details-marker]:hidden"
      >
        {/* Phones and tablets: the menu button. From `lg`: the word "More". */}
        <span className="sr-only lg:hidden">Menu</span>
        <Menu className="size-5 group-open:hidden lg:hidden" aria-hidden="true" />
        <X className="hidden size-5 group-open:block lg:group-open:hidden" aria-hidden="true" />
        <span className="hidden lg:inline">More</span>
        <ChevronDown className="hidden size-4 transition-transform group-open:rotate-180 lg:block" aria-hidden="true" />
      </summary>

      <div
        id="site-menu"
        ref={panel}
        className="absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-y border-line bg-surface shadow-lg lg:left-auto lg:right-8 lg:w-64 lg:rounded-b-lg lg:border-x"
        onClick={(event) => {
          // Following a link is a client-side navigation: the header stays, so close the panel.
          if ((event.target as Element).closest("a") && details.current) details.current.open = false;
        }}
      >
        <nav aria-label={portal ? (portal.kind === "admin" ? "Administration menu" : "Portal menu") : "Main menu"} className="mx-auto w-full max-w-[75rem] px-3 py-3 sm:px-4 md:px-8 lg:px-2 lg:py-2">
          {/* Administrators: the switch between the portal's menus and the public ones. Nothing for anyone else. */}
          <NavLocationWatcher onChange={setLocation} />
          <AdminViewSwitch
            className="mb-2 w-full justify-between border-b border-line px-3 pb-2 lg:hidden"
            onSwitched={() => {
              if (details.current) details.current.open = false;
            }}
          />
          {portal && admin && (
            <>
              <Link href={portal.home} aria-current={current(portal.home)} className={linkClass}>
                Dashboard
              </Link>
              {admin.map((group) => (
                <section key={group.label} className="mt-2 border-t border-line pt-2">
                  <h2 className="px-3 py-1 font-sans text-xs font-semibold uppercase tracking-wide text-muted">{group.label}</h2>
                  <ul className="grid gap-x-4 sm:grid-cols-2">
                    {group.items.map((item) => (
                      <li key={item.href}>
                        <Link href={item.href} aria-current={current(item.href)} className={linkClass}>
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )}
          <ul className={admin ? "hidden" : "grid gap-x-4 sm:grid-cols-2 lg:grid-cols-1"}>
            {items.map((item) => (
              <li key={item.href} className={onlyOverflow(item.href)}>
                <Link href={item.href} aria-current={current(item.href)} className={linkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          {!admin && secondary.length > 0 && (
            <ul className="mt-2 grid gap-x-4 border-t border-line pt-2 sm:grid-cols-2 lg:grid-cols-1">
              {secondary.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} aria-current={current(item.href)} className={linkClass}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {status === "anonymous" && (
            <ul className="mt-2 grid gap-2 border-t border-line pt-3 sm:grid-cols-2 lg:hidden">
              <li>
                <ButtonLink href="/sign-in" variant="secondary" size="lg" className="w-full">
                  Sign in
                </ButtonLink>
              </li>
              <li>
                <ButtonLink href="/register" size="lg" className="w-full">
                  Sign up
                </ButtonLink>
              </li>
            </ul>
          )}
        </nav>
      </div>
    </details>
  );
}
