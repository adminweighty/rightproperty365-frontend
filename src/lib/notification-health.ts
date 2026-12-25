/**
 * Notification delivery health for the administrators' screen
 * (`GET /v1/admin/notifications/health`, FR-065). Pure helpers: no imports,
 * so the unit tests can load this file directly.
 */

export type NotificationHealth = {
  push: { enabled: boolean; provider: string };
  /** channel -> status -> count */
  deliveries: Record<string, Record<string, number>>;
  deadLetterBacklog: number;
  oldestUnattemptedAt: string | null;
  oldestUnattemptedAgeSeconds: number | null;
  notificationsLast24h: number;
  unreadTotal: number;
  generatedAt: string | null;
};

const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0);
const str = (value: unknown): string | null => (typeof value === "string" && value !== "" ? value : null);
const obj = (value: unknown): Record<string, unknown> => (value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {});

/** Reads the API's answer, tolerating missing parts. */
export function readNotificationHealth(raw: unknown): NotificationHealth {
  const data = obj(raw);
  const push = obj(data.push);
  const deliveries: NotificationHealth["deliveries"] = {};
  for (const [channel, statuses] of Object.entries(obj(data.deliveries))) {
    deliveries[channel] = {};
    for (const [status, count] of Object.entries(obj(statuses))) deliveries[channel][status] = num(count);
  }
  const age = data.oldest_unattempted_age_seconds;
  return {
    push: { enabled: push.enabled === true, provider: str(push.provider) ?? "disabled" },
    deliveries,
    deadLetterBacklog: num(data.dead_letter_backlog),
    oldestUnattemptedAt: str(data.oldest_unattempted_at),
    oldestUnattemptedAgeSeconds: typeof age === "number" && Number.isFinite(age) ? Math.max(0, Math.floor(age)) : null,
    notificationsLast24h: num(data.notifications_last_24h),
    unreadTotal: num(data.unread_total),
    generatedAt: str(data.generated_at),
  };
}

const CHANNEL_LABELS: Record<string, string> = { PUSH: "Phone notifications", EMAIL: "Email" };
const STATUS_LABELS: Record<string, string> = {
  PENDING: "Waiting to be sent",
  ATTEMPTED: "Being sent",
  PROVIDER_ACCEPTED: "Handed to the provider",
  FAILED: "Failed, will be tried again",
  DEAD: "Given up",
};
/** The order statuses are shown in; unknown ones follow in name order. */
const STATUS_ORDER = ["PENDING", "ATTEMPTED", "PROVIDER_ACCEPTED", "FAILED", "DEAD"];

export function channelLabel(channel: string): string {
  return CHANNEL_LABELS[channel] ?? channel.charAt(0) + channel.slice(1).toLowerCase().replaceAll("_", " ");
}

export function deliveryStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status.charAt(0) + status.slice(1).toLowerCase().replaceAll("_", " ");
}

export type DeliveryRow = { channel: string; channelLabel: string; status: string; statusLabel: string; count: number; problem: boolean };

/** One row per channel and status, channels by name, statuses in pipeline order. */
export function deliveryRows(health: NotificationHealth): DeliveryRow[] {
  const rows: DeliveryRow[] = [];
  for (const channel of Object.keys(health.deliveries).sort()) {
    const statuses = Object.keys(health.deliveries[channel]).sort((a, b) => {
      const ia = STATUS_ORDER.indexOf(a);
      const ib = STATUS_ORDER.indexOf(b);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? STATUS_ORDER.length : ia) - (ib === -1 ? STATUS_ORDER.length : ib);
      return a.localeCompare(b);
    });
    for (const status of statuses) {
      const count = health.deliveries[channel][status];
      rows.push({
        channel,
        channelLabel: channelLabel(channel),
        status,
        statusLabel: deliveryStatusLabel(status),
        count,
        problem: (status === "DEAD" || status === "FAILED") && count > 0,
      });
    }
  }
  return rows;
}

/** After this long with a delivery nobody tried, the worker is probably not running. */
export const UNATTEMPTED_ALERT_SECONDS = 15 * 60;

/** "45 seconds", "12 minutes", "3 hours", "2 days". */
export function ageText(seconds: number): string {
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? "" : "s"}`;
  if (seconds < 60) return plural(Math.max(0, Math.floor(seconds)), "second");
  if (seconds < 3600) return plural(Math.floor(seconds / 60), "minute");
  if (seconds < 86400) return plural(Math.floor(seconds / 3600), "hour");
  return plural(Math.floor(seconds / 86400), "day");
}

export type HealthVerdict = { tone: "success" | "warning" | "danger"; title: string; detail: string };

/** The one-line verdict at the top of the screen. */
export function healthVerdict(health: NotificationHealth): HealthVerdict {
  const age = health.oldestUnattemptedAgeSeconds;
  if (age !== null && age >= UNATTEMPTED_ALERT_SECONDS) {
    return {
      tone: "danger",
      title: `A notification has waited ${ageText(age)} without being tried.`,
      detail: "Notifications are usually sent within a minute. The worker may be stopped: check that it is running and read its logs.",
    };
  }
  if (health.deadLetterBacklog > 0) {
    return {
      tone: "warning",
      title: `${health.deadLetterBacklog} ${health.deadLetterBacklog === 1 ? "notification was" : "notifications were"} given up on.`,
      detail: "Each was tried several times and failed every time. The worker's logs say why (an invalid device, or the provider refusing).",
    };
  }
  return { tone: "success", title: "Notifications are being delivered.", detail: "Nothing is stuck and nothing has been given up on." };
}
