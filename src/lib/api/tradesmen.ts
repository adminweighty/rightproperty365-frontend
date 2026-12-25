import { apiFetch } from "@/lib/api/http";
import type { TradesmanReason } from "@/lib/tradesmen";

/*
 * "List My Services in the Tradesmen Directory" (API 0.68.0). Every account
 * role except the seeker roles, once verified; the API decides on every
 * request. Read in the browser with the session cookie, never cached.
 */

export type MyTradesmanService = { code: string; label: string; category: { code: string; label: string }; active: boolean };

export type MyTradesmanListing = {
  eligible: boolean;
  reason: TradesmanReason | null;
  listed: boolean;
  /** No profile to reuse: the first save must send the business details. */
  needs_business: boolean;
  /** The public profile the listing uses. `public` false: saved, but not shown until the profile is. */
  profile: { kind: string; slug: string; name: string; public: boolean } | null;
  /** The selection, including services that are no longer offered (`active` false). */
  services: MyTradesmanService[];
  limits: { services: number; name: number; description: number };
};

export type TradesmanBusiness = {
  name: string;
  description: string;
  country: string;
  city?: string;
  city_name?: string;
  region_name?: string;
};

const PATH = "/v1/me/tradesman-listing";

export const getMyTradesmanListing = () => apiFetch<MyTradesmanListing>(PATH, { cache: "no-store" });

/** Opts in, or replaces the selection. 400 on `services` or `business.*`; 403 `TRADESMEN_NOT_ELIGIBLE`. */
export const saveMyTradesmanListing = (services: string[], business?: TradesmanBusiness) =>
  apiFetch<MyTradesmanListing>(PATH, { method: "PUT", body: business ? { services, business } : { services }, cache: "no-store" });

/** Opts out. The selection is kept for opting in again. */
export const leaveTradesmen = () => apiFetch<void>(PATH, { method: "DELETE", cache: "no-store" });
