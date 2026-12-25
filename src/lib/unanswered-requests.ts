/**
 * The administrators' queue of unanswered requests (API 0.76.0). Pure
 * helpers: no imports, so the unit tests can load this file directly.
 */

export type UnansweredRequest = {
  request_id: string;
  reference: string;
  listing_id: string;
  listing: { slug: string; title: string; reference: string } | null;
  request_type: string;
  stage: string;
  stage_label: string;
  recipient_type: string;
  organisation_id: string | null;
  assignee_user_id: string | null;
  assignee_name: string | null;
  created_at: string;
  waiting_since: string;
  waiting_hours: number;
  reminded_at: string | null;
  escalated_at: string | null;
};

export type UnansweredPage = {
  items: UnansweredRequest[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  min_hours: number;
};

/** The waits the screen offers; the first is the default. */
export const WAIT_CHOICES = [
  { hours: 24, label: "A day or more" },
  { hours: 72, label: "Three days or more" },
  { hours: 0, label: "All unanswered" },
] as const;

/** The wait from the address: one of the choices, otherwise the default. */
export function waitFrom(raw: string | null | undefined): number {
  const value = Number(raw);
  return raw !== null && raw !== undefined && raw !== "" && WAIT_CHOICES.some((choice) => choice.hours === value) ? value : WAIT_CHOICES[0].hours;
}

/** "5 hours", "1 day", "3 days 4 hours". */
export function waitingText(hours: number): string {
  const whole = Math.max(0, Math.floor(hours));
  if (whole < 1) return "Less than an hour";
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (whole < 24) return plural(whole, "hour");
  const days = Math.floor(whole / 24);
  const rest = whole % 24;
  return rest === 0 ? plural(days, "day") : `${plural(days, "day")} ${plural(rest, "hour")}`;
}

/** Who holds the request, in words. */
export function heldBy(item: Pick<UnansweredRequest, "recipient_type" | "assignee_name">): string {
  if (item.recipient_type === "ORGANISATION") return "The organisation's inbox (nobody has picked it up)";
  if (item.recipient_type === "SELLER") return item.assignee_name ? `${item.assignee_name} (the owner)` : "The owner";
  return item.assignee_name ?? "An agent";
}

/** What the system has done about it so far. */
export function chaseState(item: Pick<UnansweredRequest, "reminded_at" | "escalated_at" | "organisation_id">): {
  tone: "neutral" | "warning" | "danger";
  label: string;
} {
  if (item.escalated_at) return { tone: "danger", label: item.organisation_id ? "Escalated to the owners" : "Past the escalation time" };
  if (item.reminded_at) return { tone: "warning", label: "Reminder sent" };
  return { tone: "neutral", label: "No reminder yet" };
}
