import type { Paged } from "@/lib/api/admin-users";
import { apiFetch } from "@/lib/api/http";
import { organisationQuery } from "@/lib/organisation-admin";

/*
 * Organisations as account administration sees them (API 0.72.0, BR-018).
 * SUPER_ADMIN, PLATFORM_ADMIN and SUPPORT read them; SUPER_ADMIN and
 * PLATFORM_ADMIN suspend one with a reason and reinstate it. Suspending takes
 * the business out of public view in one action: its listings leave search,
 * its directory profiles are hidden and it gets no new requests. Nothing is
 * deleted.
 */

export type OrganisationStatus = "ACTIVE" | "SUSPENDED" | "CLOSED";

export type AdminOrganisation = {
  id: string;
  name: string;
  kind: string;
  market_code: string;
  status: OrganisationStatus;
  created_at: string;
  /** Active members with an active account. */
  members: number;
  /** Published, unexpired listings; public only while the organisation is ACTIVE. */
  live_listings: number;
  /** Published directory profiles (0 while suspended). */
  public_profiles: number;
  suspension: { at: string; reason: string; by: string } | null;
};

export const ORGANISATION_STATUS: Record<OrganisationStatus, { label: string; tone: "success" | "warning" | "neutral" }> = {
  ACTIVE: { label: "Active", tone: "success" },
  SUSPENDED: { label: "Suspended", tone: "warning" },
  CLOSED: { label: "Closed", tone: "neutral" },
};

export type OrganisationQuery = { q?: string; status?: OrganisationStatus; kind?: string; market?: string; page?: number };

export const adminListOrganisations = (query: OrganisationQuery) =>
  apiFetch<Paged<AdminOrganisation>>(`/v1/admin/organisations${organisationQuery(query)}`, { cache: "no-store" });

export const adminGetOrganisation = (id: string) =>
  apiFetch<{ organisation: AdminOrganisation }>(`/v1/admin/organisations/${id}`, { cache: "no-store" });

/** 400 `fields.reason`, 404 `ORGANISATION_NOT_FOUND`, 409 `ORGANISATION_STATE_CONFLICT`. */
export const adminSuspendOrganisation = (id: string, reason: string) =>
  apiFetch<{ organisation: AdminOrganisation }>(`/v1/admin/organisations/${id}/suspend`, { method: "POST", body: { reason } });

export const adminReinstateOrganisation = (id: string, note: string) =>
  apiFetch<{ organisation: AdminOrganisation }>(`/v1/admin/organisations/${id}/reinstate`, {
    method: "POST",
    body: note ? { note } : {},
  });
