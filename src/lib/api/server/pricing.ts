import { cacheLife, cacheTag } from "next/cache";
import type { Pricing } from "@/lib/api/subscriptions";
import { apiGet } from "./client";

/**
 * The pricing packages on offer and the founding offer (API 0.63.0,
 * `GET /v1/pricing`). The same in every country. The API caches the answer
 * for a minute; so does this.
 */
export async function getPricing(): Promise<Pricing> {
  "use cache";
  cacheLife("minutes");
  cacheTag("packages");
  // An API from before 0.63.0 has no such route: no packages to show, and the page says so.
  const { status, data } = await apiGet<Pricing>("/v1/pricing", [404]);
  if (status !== 200) return { packages: [], founding: { enabled: false, places: 0, places_left: 0, taken: 0, lock_months: 0 }, payment_note: "" };
  return data;
}
