import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Geist_Mono, Inter } from "next/font/google";
import { AnalyticsRoot } from "@/components/analytics/analytics-root";
import { getLanguages } from "@/lib/api/server/languages";
import { apiAtBuild } from "@/lib/api/server/load";
import { pageLanguage, SITE_LANGUAGE } from "@/lib/languages";
import { NotificationsProvider } from "@/components/account/notifications-provider";
import { AuthProvider } from "@/components/auth/auth-provider";
import { NavProgress } from "@/components/layout/nav-progress";
import { SavedListingsProvider } from "@/components/listings/saved-listings-provider";
import { SiteFooter } from "@/components/layout/site-footer";
import { PortalShell } from "@/components/layout/portal-shell";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { SiteHeader } from "@/components/layout/site-header";
import { ReacceptanceBanner } from "@/components/legal/reacceptance-banner";
import { TestSiteBanner } from "@/components/layout/test-site-banner";
import { SiteMotion } from "@/components/motion/site-motion";
import { env } from "@/lib/env";
import "./globals.css";

// Inter is the brand typeface (logo kit v4.1); it serves headings and body.
const sans = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl),
  title: {
    default: "RightProperty365 | Property for sale, rentals and short-lets",
    template: "%s | RightProperty365",
  },
  description:
    "Search property for sale, rentals and short-lets from verified agents and owners. Send an enquiry and track it until the agent replies.",
  manifest: "/site.webmanifest",
  applicationName: "RightProperty365",
  // Public pages are indexable by default. Private pages set
  // `robots: { index: false }`, which replaces this whole object.
  robots: { index: true, follow: true, "max-image-preview": "large" },
  // A page that sets `openGraph` replaces this object (metadata merges
  // shallowly), so pages repeat `type` and set their own title and url.
  openGraph: { type: "website", siteName: "RightProperty365", locale: "en_GB" },
  twitter: { card: "summary_large_image" },
};

// The site is white for everyone, whatever theme the operating system uses
// (design/foundations/color.md). The value is the `bg.page` token.
export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

/**
 * The language of the page (BR-020): the API's default language. A build
 * without the API, or an API that cannot be reached, is English, which is
 * what the site is written in.
 */
async function siteLanguage(): Promise<string> {
  if (!apiAtBuild) return SITE_LANGUAGE;
  try {
    return pageLanguage(await getLanguages());
  } catch {
    return SITE_LANGUAGE;
  }
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang={await siteLanguage()}
      className={`${sans.variable} ${mono.variable} h-full antialiased`}
    >
      <head>
        {/* Logos and every request the page makes go to the API: open that connection early. */}
        <link rel="preconnect" href={env.apiUrl} />
      </head>
      <body className="flex min-h-full flex-col">
        <AuthProvider>
          {/* The saved hearts are read in the browser, so cached pages stay the same for everyone. */}
          <SavedListingsProvider>
            {/* The unread count behind the header bell, read in the browser for the same reason. */}
            <NotificationsProvider>
              {/* Says at once that a clicked link was taken, while the next page loads. */}
              <NavProgress />
              <TestSiteBanner />
              <SiteHeader />
              {/* "We've updated our Terms": signed-in people with a version to accept again. Usually renders nothing. */}
              <Suspense fallback={null}>
                <ReacceptanceBanner />
              </Suspense>
              {/* The page; in a portal (administrator or professional) the portal's menus stand to its left. */}
              <PortalShell>{children}</PortalShell>
              <SiteFooter />
              <SiteMotion />
              {/* A new page opens at its top, wherever the link to it was. */}
              {/* It reads the address, which is only known at request time: inside Suspense, or prerendering fails. */}
              <Suspense fallback={null}>
                <ScrollToTop />
              </Suspense>
              {/* First-party listing measurement: a client island that renders nothing (src/lib/analytics). */}
              <AnalyticsRoot />
            </NotificationsProvider>
          </SavedListingsProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
