import Link from "next/link";
import { NotificationBell } from "@/components/account/notification-bell";
import { AccountMenu } from "@/components/auth/account-menu";
import { AdminViewSwitch } from "@/components/layout/admin-view-switch";
import { Logo } from "@/components/layout/logo";
import { MainNav } from "@/components/layout/main-nav";
import { navItems, professionalsLink } from "@/components/layout/nav-items";
import { SiteMenu } from "@/components/layout/site-menu";
import { ButtonLink } from "@/components/ui/button";

/**
 * White, sticky, 64px. Logo, inline navigation from `lg` (in a portal the
 * menus are in the left side navigation, and the bar names the portal), the session control
 * and, below `lg`, the menu button. The bar never wraps: the logo is the one
 * part that may shrink on the narrowest phones.
 *
 * Once the page has been scrolled (`data-scrolled`, set by `SiteMotion`) the
 * bar gains a shadow and the logo is drawn slightly smaller. Its height does
 * not change, so nothing under it moves.
 */
export function SiteHeader() {
  return (
    <header data-site-header className="group/header sticky top-0 z-40 border-b border-line bg-surface transition-shadow duration-200 ease-standard data-scrolled:shadow-md">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:shadow-md"
      >
        Skip to content
      </a>
      <div className="mx-auto flex h-16 w-full max-w-[75rem] items-center gap-2 px-3 has-[[data-portal-bar]]:max-w-none sm:gap-4 sm:px-4 md:px-8 lg:has-[[data-portal-bar]]:px-6 xl:gap-3">
        <Link href="/" aria-label="RightProperty365 home" className="min-w-0 shrink rounded-md lg:shrink-0">
          <Logo className="h-6 max-w-full origin-left transition-transform duration-200 ease-standard motion-safe:group-data-scrolled/header:scale-90 sm:h-8 xl:h-7" />
        </Link>

        {/* The public menus; in a portal, its name (the portal's menus are in the side navigation). */}
        <MainNav items={navItems} />

        <div className="ml-auto flex shrink-0 items-center gap-2 pl-2 xl:pl-0">
          {/* Signed-in only, drawn in the browser: the bar the server renders is the same for everyone. */}
          {/* Administrators only: the portal's menus, or the site as a visitor sees it. Below `lg` it is in the menu panel. */}
          <AdminViewSwitch className="max-lg:hidden" labelClassName="max-xl:sr-only" />
          <NotificationBell />
          <AccountMenu professionals={professionalsLink} />
          {/* The session control needs JavaScript; without it, sign-in and sign-up are still one tap away. */}
          <noscript>
            <span className="flex items-center gap-2">
              <ButtonLink href="/sign-in" variant="ghost">
                Sign in
              </ButtonLink>
              <ButtonLink href="/register" className="max-sm:hidden">
                Sign up
              </ButtonLink>
            </span>
          </noscript>
          <SiteMenu items={navItems} secondary={[professionalsLink]} />
        </div>
      </div>
    </header>
  );
}
