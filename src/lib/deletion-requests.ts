/*
 * Account deletion as a tracked request (API 0.73.0, FR-004). Pure helpers:
 * no imports, so `npm test` can load this file directly.
 */

export type DeletionStatus = "REQUESTED" | "VERIFYING" | "PROCESSING" | "COMPLETED" | "REJECTED" | "WITHDRAWN";

export const DELETION_STATUS: Record<DeletionStatus, { label: string; tone: "info" | "warning" | "success" | "danger" | "neutral"; meaning: string }> = {
  REQUESTED: { label: "Requested", tone: "info", meaning: "We have your request. Nothing has been deleted yet." },
  VERIFYING: { label: "Checking it is you", tone: "warning", meaning: "Our team is confirming that the request came from the account holder." },
  PROCESSING: { label: "Being deleted", tone: "warning", meaning: "The request is confirmed and the account is being deleted." },
  COMPLETED: { label: "Deleted", tone: "success", meaning: "The account has been deleted." },
  REJECTED: { label: "Not carried out", tone: "danger", meaning: "We did not delete the account. It is unchanged." },
  WITHDRAWN: { label: "Withdrawn", tone: "neutral", meaning: "The request was withdrawn. The account is unchanged." },
};

export const isOpenDeletion = (status: string) => status === "REQUESTED" || status === "VERIFYING" || status === "PROCESSING";

/** The steps of the process, each marked done, current or still to come. */
export function deletionSteps(status: DeletionStatus): { label: string; state: "done" | "current" | "todo" }[] {
  const order: DeletionStatus[] = ["REQUESTED", "VERIFYING", "PROCESSING", "COMPLETED"];
  const at = order.indexOf(status);
  if (at < 0) return [];
  return order.map((step, index) => ({
    label: DELETION_STATUS[step].label,
    state: index < at || status === "COMPLETED" ? "done" : index === at ? "current" : "todo",
  }));
}

const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * A reference as the API writes it ("DEL-7K2M-9QXA-41TB-HW6R"), or undefined
 * when the text cannot be one. Case, spaces and missing dashes are forgiven.
 */
export function normaliseDeletionReference(raw: string): string | undefined {
  const compact = raw.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (!compact.startsWith("DEL") || compact.length !== 19) return undefined;
  const body = compact.slice(3);
  for (const char of body) if (!ALPHABET.includes(char)) return undefined;
  return `DEL-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12)}`;
}

/** What the administrator may do next with a request. */
export function deletionActions(status: string): ("verify" | "approve" | "reject")[] {
  if (status === "REQUESTED") return ["verify", "reject"];
  if (status === "VERIFYING" || status === "PROCESSING") return ["approve", "reject"];
  return [];
}
