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
  const { data } = await apiGet<Pricing>("/v1/pricing");
  return data;
}
