import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

/**
 * Whether the API answers when `next build` starts (README, "Builds and the
 * API"). The answer is compiled into the server code as RP_API_AT_BUILD, so
 * the build and the server it produces always agree on it:
 *
 *   "1"  pages are prerendered with API data and need no <Suspense> around it
 *   "0"  API-backed parts are left as loading placeholders in the build and
 *        rendered on each request (CI, or BUILD_WITHOUT_API=1)
 *
 * Outside a production build (next dev) it is "1": the API is expected to run.
 */
async function apiAnswersAtBuild(phase: string): Promise<boolean> {
  if (phase !== PHASE_PRODUCTION_BUILD) return true;
  if (process.env.BUILD_WITHOUT_API === "1") return false;
  // The same address the server-side readers use (src/lib/api/server/client.ts).
  const base = (process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080").replace(/\/+$/, "");
  try {
    const response = await fetch(`${base}/readyz`, { signal: AbortSignal.timeout(3000) });
    return response.ok;
  } catch {
    return false;
  }
}

/** Mirrors `env.testSite` in src/lib/env.ts (this file cannot import from src). */
function isTestSite(): boolean {
  const flag = process.env.NEXT_PUBLIC_TEST_SITE;
  if (flag === "1") return true;
  if (flag === "0") return false;
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").hostname.startsWith("staging.");
  } catch {
    return false;
  }
}

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  // Frames only (API 0.28.0): the YouTube player of a listing's video tour is
  // the one thing the site frames. There is no site-wide CSP; this sets only
  // `frame-src`, so scripts, styles, images and workers are not restricted by
  // it. A new embed (a map, a document viewer in a frame) must add its origin
  // here. PDFs open in a new tab from a blob: URL, which is not a frame.
  // Map tiles (Leaflet, API 0.29.0) are plain images and need no frame.
  { key: "Content-Security-Policy", value: "frame-src https://www.youtube-nocookie.com https://www.youtube.com" },
];

const nextConfig = async (phase: string): Promise<NextConfig> => ({
  env: { RP_API_AT_BUILD: (await apiAnswersAtBuild(phase)) ? "1" : "0" },
  // Self-contained server bundle for the Docker image (FR-049).
  output: "standalone",
  poweredByHeader: false,
  // Crawlers get <title>, canonical and robots in the initial <head>. By
  // default Next.js streams request-time metadata into <body> for browsers and
  // for Googlebot; Google only honours rel=canonical in <head>, and the search
  // pages rely on canonical and noindex being read correctly (docs/seo.md).
  // This is Next's default list plus Googlebot and generic crawler names.
  // Browsers keep streaming metadata and the prerendered shell.
  htmlLimitedBots:
    /Googlebot|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight|bot\b|crawler|spider/i,
  images: {
    // AVIF where the browser takes it (about a fifth smaller than WebP), WebP
    // otherwise, the original format for anything older. Each size is encoded
    // once and then served from the image cache.
    formats: ["image/avif", "image/webp"],
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      // The service providers' directory became the Tradesmen page (API 0.68.0).
      // A link that named a trade keeps it: a trade is now a service.
      {
        source: "/directory/service-providers",
        has: [{ type: "query", key: "trade", value: "(?<trade>[a-z0-9-]+)" }],
        destination: "/tradesmen?service=:trade",
        permanent: true,
      },
      { source: "/directory/service-providers", destination: "/tradesmen", permanent: true },
      // Venues are hired by the hour and have their own page, not a result page of the rentals.
      {
        source: "/listings",
        has: [{ type: "query", key: "rental", value: "venue" }],
        destination: "/venues",
        permanent: false,
      },
    ];
  },
  async headers() {
    // A test copy of the site must not appear in search results, whatever a
    // page's own robots metadata says. Same rule as `env.testSite` in
    // src/lib/env.ts.
    const headers = isTestSite()
      ? [...securityHeaders, { key: "X-Robots-Tag", value: "noindex, nofollow" }]
      : securityHeaders;
    return [{ source: "/:path*", headers }];
  },
});

export default nextConfig;
