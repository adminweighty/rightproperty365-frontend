import { apiFetch } from "@/lib/api/http";
import type { PlatformRole } from "@/lib/api/auth";

/**
 * Listings managed for an account by an administrator (API 0.69.0). The
 * listing operations themselves are the ordinary ones under another prefix
 * (lib/listing-scope); these two find the account and say who it lists for.
 */
export const ASSIST_ROLES: readonly PlatformRole[] = ["SUPER_ADMIN", "PLATFORM_ADMIN", "FINANCE_ADMIN"];

export type AssistedOrganisation = {
  id: string;
  name: string;
  kind: string;
  market_code: string;
  role: string;
  role_label: string;
};

export type AssistedAccount = {
  id: string;
  name: string;
  email: string;
  can_list: boolean;
  /** Why listings cannot be managed for the account; null when they can. */
  reason: string | null;
  direct_owner: boolean;
  organisations: AssistedOrganisation[];
};

export type AssistedAccountPage = { items: AssistedAccount[]; page: number; page_size: number; total: number };

export const ASSISTED_PAGE_SIZE = 20;

export function listAssistedAccounts(q: string, page: number) {
  const params = new URLSearchParams({ page: String(page), page_size: String(ASSISTED_PAGE_SIZE) });
  if (q) params.set("q", q);
  return apiFetch<AssistedAccountPage>(`/v1/admin/assisted-accounts?${params}`, { cache: "no-store" });
}

export const getAssistedAccount = (id: string) =>
  apiFetch<{ account: AssistedAccount }>(`/v1/admin/assisted/${encodeURIComponent(id)}`, { cache: "no-store" });
