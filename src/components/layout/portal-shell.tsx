"use client";

import {
  BarChart3,
  Briefcase,
  ChevronDown,
  CreditCard,
  FileText,
  Home,
  Inbox,
  KeyRound,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isUnder, type Portal } from "@/components/layout/admin-nav-items";
import { usePortalNav } from "@/components/layout/main-nav";
import { cn } from "@/lib/cn";

/** One icon per group of the portals' menus, by the group's name. */
const GROUP_ICONS: Record<string, LucideIcon> = {
  Reviews: ShieldCheck,
  Accounts: Users,
  Billing: CreditCard,
  Setup: Settings,
  Insights: BarChart3,
  Leads: Inbox,
  Listings: Home,
  Lettings: KeyRound,
  Documents: FileText,
  Business: Briefcase,
};

const item = "flex min-h-10 items-center rounded-md px-3 text-sm transition-colors";
const idle = "text-muted hover:bg-sunken hover:text-ink";
const current = "bg-primary-soft font-semibold text-primary-ink";

/**
 * The portal's left side navigation, from `lg`: the dashboard, then each
 * group of pages under its own heading, which can be folded away. The page
 * being read is marked, and its group is always open. Below `lg` the same
 * pages are in the header's menu panel.
 */
function PortalSidebar({ portal }: { portal: Portal }) {
  const pathname = usePathname();
  return (
    <aside data-portal-sidebar className="hidden w-64 shrink-0 border-r border-line bg-surface lg:block">
      {/* Stays in view under the sticky header while the page scrolls, and scrolls itself when it is taller than the window. */}
      <nav aria-label={portal.kind === "admin" ? "Administration" : "Your portal"} className="sticky top-16 max-h-[calc(100dvh-4rem)] overflow-y-auto px-3 py-5">
        <Link href={portal.home} aria-current={pathname === portal.home ? "page" : undefined} className={cn(item, "gap-3 font-semibold", pathname === portal.home ? current : "text-ink hover:bg-sunken")}>
          <LayoutDashboard className="size-5 shrink-0" aria-hidden="true" />
          Dashboard
        </Link>
        {portal.groups.map((group) => {
          const Icon = GROUP_ICONS[group.label] ?? FileText;
          const here = group.items.some((entry) => isUnder(pathname, entry.href));
          return (
            // `key` includes `here`, so arriving on a page inside a folded group opens it.
            <details key={`${group.label}-${here}`} open className="group/nav mt-4">
              <summary className="flex min-h-10 cursor-pointer list-none items-center gap-3 rounded-md px-3 text-xs font-semibold uppercase tracking-wide text-subtle hover:bg-sunken hover:text-ink [&::-webkit-details-marker]:hidden">
                <Icon className={cn("size-5 shrink-0", here ? "text-primary-ink" : "text-muted")} aria-hidden="true" />
                <span className="flex-1">{group.label}</span>
                <ChevronDown className="size-4 transition-transform duration-150 group-open/nav:rotate-180" aria-hidden="true" />
              </summary>
              <ul className="mt-1 space-y-0.5 border-l border-line pl-2 ml-[1.375rem]">
                {group.items.map((entry) => {
                  const active = isUnder(pathname, entry.href);
                  return (
                    <li key={entry.href}>
                      <Link href={entry.href} aria-current={active ? "page" : undefined} className={cn(item, active ? current : idle)}>
                        {entry.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </details>
          );
        })}
      </nav>
    </aside>
  );
}

/**
 * The page area under the header. For visitors and customers it is the page
 * alone, exactly as before. In a portal (an administrator's or a
 * professional's, with its view switched on) the portal's menus stand to the
 * left of the page from `lg`, and the page sits on a quiet grey so its white
 * cards and charts stand out.
 */
export function PortalShell({ children }: { children: ReactNode }) {
  const portal = usePortalNav();
  if (!portal) {
    return (
      <main id="main" className="flex-1">
        {children}
      </main>
    );
  }
  return (
    <div className="flex flex-1">
      <PortalSidebar portal={portal} />
      <main id="main" data-portal={portal.kind} className="min-w-0 flex-1 bg-sunken">
        {children}
      </main>
    </div>
  );
}
