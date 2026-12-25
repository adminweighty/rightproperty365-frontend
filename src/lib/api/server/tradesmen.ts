import { cacheLife, cacheTag } from "next/cache";
import type { DirectoryProfile } from "@/lib/api/types";
import { TRADESMEN_KIND, type ServiceCategory, type TradesmenFilters } from "@/lib/tradesmen";
import { apiGet, queryString } from "./client";

/** A profile in the Tradesmen directory: any directory profile, with the active services it offers. */
export type TradesmanProfile = DirectoryProfile & {
  offered_services: { code: string; label: string; category: { code: string; label: string } }[];
};

export type TradesmenPage = {
  items: TradesmanProfile[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
};

export const TRADESMEN_PAGE_SIZE = 12;

/**
 * The directory kinds with the Tradesmen tile counting the Tradesmen
 * directory, which is where the tile leads: anyone who lists services is in
 * it, not only service-provider businesses. The kind's own count stays when
 * the directory cannot be read.
 */
export async function withTradesmenCount<T extends { code: string; count: number }>(kinds: T[]): Promise<T[]> {
  const tradesmen = await getTradesmen({}).catch(() => null);
  if (!tradesmen) return kinds;
  return kinds.map((kind) => (kind.code === TRADESMEN_KIND ? { ...kind, count: tradesmen.total } : kind));
}

/** The active service categories with their services and how many public tradesmen offer each (API 0.68.0). */
export async function getServiceCatalogue(): Promise<ServiceCategory[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("directory", "tradesmen");
  const { data } = await apiGet<{ categories: ServiceCategory[] }>("/v1/tradesmen/services");
  return data.categories ?? [];
}

/** One page of the Tradesmen directory. Null when the API refuses the filters. */
export async function getTradesmen(filters: TradesmenFilters, page = 1): Promise<TradesmenPage | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("directory", "tradesmen");
  const { status, data } = await apiGet<TradesmenPage>(
    `/v1/tradesmen${queryString({ ...filters, page, page_size: TRADESMEN_PAGE_SIZE })}`,
    [400],
  );
  return status === 200 ? data : null;
}
