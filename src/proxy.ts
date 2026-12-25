import { NextResponse } from "next/server";
import { maintenanceEndsAt, retryAfterSeconds, siteUnderMaintenance } from "@/lib/site-maintenance";

/**
 * Maintenance mode (src/lib/site-maintenance.ts). While it is on, every page
 * address shows the maintenance page and answers 503, so search engines and
 * monitors read it as temporary. The address in the browser does not change,
 * so a reload after maintenance opens the page the person asked for.
 *
 * With maintenance off this does nothing.
 */
const raw = process.env.NEXT_PUBLIC_MAINTENANCE_UNTIL;

export function proxy(request: Request) {
  if (!siteUnderMaintenance(raw)) return NextResponse.next();

  const response = NextResponse.rewrite(new URL("/maintenance", request.url), { status: 503 });
  response.headers.set("Retry-After", String(retryAfterSeconds(maintenanceEndsAt(raw), Date.now())));
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  // Pages only: the build's own files, API routes, the app-link files and
  // files with an extension (icons, images, the web manifest) are left alone.
  matcher: ["/((?!api/|_next/|\\.well-known/|.*\\.[a-zA-Z0-9]+$).*)"],
};
