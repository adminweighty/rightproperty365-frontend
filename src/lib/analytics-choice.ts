/*
 * The visitor's own analytics choice (API 0.80.0, FR-003 / FR-036). Pure:
 * no imports, so `npm test` runs it.
 *
 * Visits to listings are counted with a first-party, pseudonymous counter
 * (src/lib/analytics). The visitor is told on the first visit and can turn it
 * off there or later; the choice is kept in this browser and, when signed
 * in, on the account, which wins. Do Not Track and Global Privacy Control
 * always win: under either nothing is counted, whatever the choice.
 */

export type AnalyticsChoice = "ALLOWED" | "REFUSED";

/** Where the choice is kept in this browser (localStorage). */
export const CHOICE_KEY = "rp_analytics_choice";

/** A stored or sent value, or null when it is not a choice. */
export function parseChoice(raw: unknown): AnalyticsChoice | null {
  return raw === "ALLOWED" || raw === "REFUSED" ? raw : null;
}

/** `user.analytics` of the API; null for an account that never chose and for an API older than 0.80.0. */
export function accountChoice(analytics: unknown): AnalyticsChoice | null {
  if (!analytics || typeof analytics !== "object") return null;
  return parseChoice((analytics as { choice?: unknown }).choice);
}

/** The choice in force: the account's when it has one, else this browser's. */
export function choiceInForce(account: AnalyticsChoice | null, browser: AnalyticsChoice | null): AnalyticsChoice | null {
  return account ?? browser;
}

/**
 * True when a visit may be counted: the browser does not ask otherwise (Do
 * Not Track, Global Privacy Control) and the visitor has not refused.
 */
export function mayCount(signalsAllow: boolean, choice: AnalyticsChoice | null): boolean {
  return signalsAllow && choice !== "REFUSED";
}

/**
 * True when the first-visit notice is due: nobody chose yet, something
 * would be counted, and this is not an administrator (never counted).
 */
export function noticeDue(signalsAllow: boolean, choice: AnalyticsChoice | null, administrator: boolean): boolean {
  return signalsAllow && choice === null && !administrator;
}

/**
 * What to store on the account after sign-in: this browser's choice when the
 * account has none; nothing when the account already chose or nobody did.
 */
export function choiceToStore(account: AnalyticsChoice | null, browser: AnalyticsChoice | null): AnalyticsChoice | null {
  return account === null ? browser : null;
}

/** The one-line state for the settings page. */
export function choiceSummary(signalsAllow: boolean, choice: AnalyticsChoice | null): string {
  if (!signalsAllow) return "Your browser asks sites not to track you (Do Not Track or Global Privacy Control), so your visits are not counted.";
  if (choice === "REFUSED") return "Your visits are not counted.";
  return "Your visits are counted, without your name.";
}
