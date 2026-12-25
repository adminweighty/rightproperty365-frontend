/**
 * Proposing a viewing time from a request (API 0.77.0, FR-063): what the
 * request page says about the request's appointment. Pure, so it is tested.
 */

export type ViewingReason = "REQUEST_HAS_APPOINTMENT" | "CUSTOMER_HAS_NO_ACCOUNT" | "REQUEST_CLOSED";

export type ViewingAppointment = {
  status: string;
  proposed_by: string | null;
};

/** Why a time cannot be proposed, in words. Empty when it can. */
export function viewingBlockedText(canPropose: boolean, reason: string | null): string {
  if (canPropose) return "";
  switch (reason) {
    case "CUSTOMER_HAS_NO_ACCOUNT":
      return "This customer sent the request without an account, so they cannot accept a time here. Agree a time by phone or email instead.";
    case "REQUEST_CLOSED":
      return "This request is closed, so a time cannot be proposed for it.";
    default:
      return "";
  }
}

/** One line on where the request's appointment stands. */
export function viewingStatusText(appointment: ViewingAppointment): string {
  switch (appointment.status) {
    case "REQUESTED":
      return "The customer asked for this time. Confirm it or propose another.";
    case "RESCHEDULE_REQUESTED":
      return appointment.proposed_by === "CUSTOMER"
        ? "The customer proposed another time. Accept it or propose another."
        : "Waiting for the customer to accept the time you proposed.";
    case "CONFIRMED":
      return "The time is confirmed.";
    case "CANCELLED":
      return "The appointment was cancelled. A request has one appointment, so agree a new time in the conversation.";
    case "COMPLETED":
      return "The appointment took place.";
    case "NO_SHOW":
      return "The customer did not come.";
    default:
      return "";
  }
}

/** The proposal form's own check before anything is sent. Empty when fine. */
export function proposalError(local: string, utc: string | null, now: number): string {
  if (!local) return "Choose a date and time.";
  if (!utc) return "That is not a date and time.";
  if (new Date(utc).getTime() <= now) return "Choose a time that is still ahead.";
  return "";
}
