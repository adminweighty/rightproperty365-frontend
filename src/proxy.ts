import { NextResponse } from "next/server";
import {
  maintenanceEndsAt,
  maintenancePageHtml,
  retryAfterSeconds,
  siteUnderMaintenance,
} from "@/lib/site-maintenance";
import { maintenanceHeaders } from "@/lib/security-headers";

/**
 * Maintenance mode (src/lib/site-maintenance.ts). While it is on, every page
 * address is answered here with the maintenance page and status 503, so no
 * page of the site is reached and search engines and monitors read the
 * closure as temporary. The address in the browser does not change, so a
 * reload after maintenance opens the page the person asked for.
 *
 * The page is sent directly, not by a rewrite: behind the load balancer a
 * rewrite to this site's own address is taken for another server.
 *
 * With maintenance off this does nothing.
 */
const raw = process.env.NEXT_PUBLIC_MAINTENANCE_UNTIL;
// Same rule as `env.testSite` in src/lib/env.ts, which this file cannot import.
const flag = process.env.NEXT_PUBLIC_TEST_SITE;
const testSite = flag === "1" || (flag !== "0" && /^https?:\/\/staging\./.test(process.env.NEXT_PUBLIC_SITE_URL ?? ""));

export function proxy() {
  if (!siteUnderMaintenance(raw)) return NextResponse.next();

  const endsAt = maintenanceEndsAt(raw);
  return new NextResponse(maintenancePageHtml({ endsAt, testSite }), {
    status: 503,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Retry-After": String(retryAfterSeconds(endsAt, Date.now())),
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      // This answer does not pass through the headers of next.config.ts.
      ...Object.fromEntries(maintenanceHeaders(process.env.NEXT_PUBLIC_SITE_URL ?? "").map(({ key, value }) => [key, value])),
    },
  });
}

export const config = {
  // Pages only: the build's own files, API routes (so /api/healthz answers
  // during maintenance and the pods stay in service), the app-link files and
  // files with an extension (icons, images, the web manifest) are left alone.
  matcher: ["/((?!api/|_next/|\\.well-known/|.*\\.[a-zA-Z0-9]+$).*)"],
};
