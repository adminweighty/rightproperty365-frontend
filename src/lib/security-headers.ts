/*
 * The site's security headers (A16). Pure: no imports, so `next.config.ts`
 * and `npm test` both read it.
 *
 * The Content-Security-Policy has no nonces: pages are prerendered and
 * partially prerendered, and a nonce would make every page render on each
 * request (Next.js guide "Content Security Policy", "Without Nonces"). So
 * inline scripts and styles are allowed, and everything else is named:
 *
 *   scripts, styles, fonts  this site only (the PDF viewer's worker is bundled)
 *   connections             this site, the API, and Amazon S3 (uploads go straight
 *                           to the bucket with a signed address the API gives)
 *   images, media           any https address: listing photos come from the bucket,
 *                           map tiles from the tile server, video thumbnails from YouTube
 *   frames                  the YouTube player of a listing's video tour, nothing else
 *   framing this site       nobody (frame-ancestors, with X-Frame-Options for old browsers)
 *
 * A new embed, tile server or storage host must be added here.
 */

export type SecurityOptions = {
  /** NEXT_PUBLIC_SITE_URL. HSTS and upgrade-insecure-requests only apply when it is https. */
  siteUrl: string;
  /** NEXT_PUBLIC_API_URL. */
  apiUrl: string;
  /** `next dev`: React needs eval there, and the dev server a websocket. */
  dev?: boolean;
  /** Extra origins the browser may connect to (CSP_CONNECT_SRC, space separated): a storage host that is not Amazon S3. */
  extraConnect?: string;
};

export type Header = { key: string; value: string };

/** "https://api.example.com" from an address; null when it is not http(s). */
export function originOf(address: string | undefined): string | null {
  try {
    const url = new URL(address ?? "");
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

/** Origins from a space-separated list; anything that is not an http(s) origin (or `https://*.host`) is dropped. */
export function extraOrigins(list: string | undefined): string[] {
  return (list ?? "")
    .split(/\s+/)
    .filter((item) => /^https:\/\/\*\.[a-z0-9.-]+$/i.test(item) || (originOf(item) !== null && originOf(item) === item.replace(/\/+$/, "")))
    .map((item) => item.replace(/\/+$/, ""));
}

export function contentSecurityPolicy({ siteUrl, apiUrl, dev = false, extraConnect }: SecurityOptions): string {
  const api = originOf(apiUrl);
  const https = originOf(siteUrl)?.startsWith("https://") ?? false;
  const connect = ["'self'", ...(api ? [api] : []), "https://*.amazonaws.com", ...extraOrigins(extraConnect), ...(dev ? ["ws:"] : [])];
  // A local API is plain http: name it for images too, since "https:" does not cover it.
  const images = ["'self'", "data:", "blob:", "https:", ...(api && api.startsWith("http://") ? [api] : [])];
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src ${images.join(" ")}`,
    `media-src ${images.filter((item) => item !== "data:").join(" ")}`,
    "font-src 'self' data:",
    `connect-src ${[...new Set(connect)].join(" ")}`,
    "worker-src 'self' blob:",
    "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(https && !dev ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}

/**
 * Every security header of the site. HSTS is sent only for an https site: a
 * year, this host only (no includeSubDomains or preload, which would bind
 * hosts this site does not run).
 */
export function securityHeaders(options: SecurityOptions): Header[] {
  const https = originOf(options.siteUrl)?.startsWith("https://") ?? false;
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    ...(https && !options.dev ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
  ];
}

/**
 * The headers of the maintenance page (src/proxy.ts), which is sent on its
 * own: an inline style, an inline countdown script and the site's icon, and
 * nothing else.
 */
export function maintenanceHeaders(siteUrl: string): Header[] {
  const https = originOf(siteUrl)?.startsWith("https://") ?? false;
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Content-Security-Policy",
      value:
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
    },
    ...(https ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
  ];
}
