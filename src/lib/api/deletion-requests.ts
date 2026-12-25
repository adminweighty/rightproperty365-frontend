import type { Paged } from "@/lib/api/admin-users";
import { apiFetch } from "@/lib/api/http";
import type { DeletionStatus } from "@/lib/deletion-requests";

/*
 * Account deletion as a tracked request (API 0.73.0). Deleting stays
 * self-service (`deleteMe`); someone who cannot do that asks here, and the
 * status is read with the reference alone, also after the account is gone.
 */

export type DeletionRequestStatus = {
  reference: string;
  status: DeletionStatus;
  channel: "SELF_SERVICE" | "REQUEST";
  requested_at: string;
  verifying_at: string | null;
  processing_at: string | null;
  closed_at: string | null;
  rejection_reason: string | null;
  /** What is kept after the account is deleted, in plain sentences. */
  retained: string[];
};

export type AdminDeletionRequest = DeletionRequestStatus & {
  id: string;
  user_id: string;
  user_name: string;
  user_email: string;
  note: string;
};

/** The signed-in person's newest request (null: none), and what is kept. */
export const getOwnDeletionRequest = () =>
  apiFetch<{ request: DeletionRequestStatus | null; retained: string[] }>("/v1/me/deletion-request", { cache: "no-store" });

/** 409 `DELETION_REQUEST_OPEN`, 403 `ADMIN_ACCOUNT_CANNOT_SELF_DELETE`. */
export const requestDeletion = (note: string) =>
  apiFetch<{ request: DeletionRequestStatus }>("/v1/me/deletion-request", { method: "POST", body: note ? { note } : {} });

export const withdrawDeletionRequest = () =>
  apiFetch<{ request: DeletionRequestStatus }>("/v1/me/deletion-request", { method: "DELETE" });

/** Public: the reference is the key. 404 `DELETION_REQUEST_NOT_FOUND`. */
export const getDeletionStatus = (reference: string) =>
  apiFetch<{ request: DeletionRequestStatus }>(`/v1/account-deletion-requests/${encodeURIComponent(reference)}`, { cache: "no-store" });

export const DELETION_REQUESTS_PAGE_SIZE = 20;

/** Without a status: the open requests, oldest first. */
export const adminListDeletionRequests = (status: DeletionStatus | "", page = 1) =>
  apiFetch<Paged<AdminDeletionRequest>>(
    `/v1/admin/deletion-requests?${status ? `status=${status}&` : ""}page=${page}&page_size=${DELETION_REQUESTS_PAGE_SIZE}`,
    { cache: "no-store" },
  );

/** verify: REQUESTED > VERIFYING. approve: deletes the account (409 `SOLE_OWNER` leaves it PROCESSING). reject: needs a reason. */
export const adminMoveDeletionRequest = (id: string, action: "verify" | "approve" | "reject", reason?: string) =>
  apiFetch<{ request: AdminDeletionRequest }>(`/v1/admin/deletion-requests/${id}/${action}`, {
    method: "POST",
    body: action === "reject" ? { reason: reason ?? "" } : undefined,
  });
