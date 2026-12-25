/**
 * Site maintenance mode: the whole site is replaced by one "under
 * maintenance" page with a countdown.
 *
 * It is on while NEXT_PUBLIC_MAINTENANCE_UNTIL is set at build time. The value
 * is the time the countdown runs to, as an ISO date-time with an offset, for
 * example 2027-01-04T08:00:00+02:00. The site stays closed after that time:
 * maintenance ends only when the value is removed and the site is rebuilt.
 *
 * This file has no imports so that `src/proxy.ts` and the tests can use it.
 */

/** True when the site is under maintenance. Any non-blank value switches it on. */
export function siteUnderMaintenance(raw: string | undefined | null): boolean {
  return typeof raw === "string" && raw.trim() !== "";
}

/** The time the countdown runs to, in milliseconds, or null when there is none or it cannot be read. */
export function maintenanceEndsAt(raw: string | undefined | null): number | null {
  if (!siteUnderMaintenance(raw)) return null;
  const time = Date.parse((raw as string).trim());
  return Number.isNaN(time) ? null : time;
}

export type CountdownParts = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  /** True once the end time has been reached. */
  done: boolean;
};

/** Splits the time left into days, hours, minutes and seconds. Never negative. */
export function countdownParts(endsAt: number, now: number): CountdownParts {
  const left = Math.max(0, Math.floor((endsAt - now) / 1000));
  return {
    days: Math.floor(left / 86400),
    hours: Math.floor((left % 86400) / 3600),
    minutes: Math.floor((left % 3600) / 60),
    seconds: left % 60,
    done: left === 0,
  };
}

/** Seconds for a Retry-After header: the time left, and at least five minutes. */
export function retryAfterSeconds(endsAt: number | null, now: number): number {
  const left = endsAt === null ? 0 : Math.ceil((endsAt - now) / 1000);
  return Math.max(300, left);
}

/** The end time as people read it, in Harare time: "Monday 4 January 2027 at 08:00". */
export function maintenanceEndLabel(endsAt: number): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Harare",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(endsAt));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} ${part("month")} ${part("year")} at ${part("hour")}:${part("minute")}`;
}
