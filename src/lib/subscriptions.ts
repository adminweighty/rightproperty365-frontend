/**
 * Words, formats and checks shared by the subscription pages (the
 * professional's own page and the administrators' pages). Pure functions with
 * no imports from the app.
 */

type Tone = "neutral" | "primary" | "accent" | "success" | "warning" | "danger" | "info";

/** The API's periods (0.70.0), shortest first. */
export const PERIODS = ["ONE_OFF", "WEEKLY", "FORTNIGHTLY", "MONTHLY", "TWO_MONTHS", "QUARTERLY", "YEARLY"] as const;

export const PERIOD_LABELS: Record<string, string> = {
  ONE_OFF: "One-off",
  WEEKLY: "Weekly",
  FORTNIGHTLY: "Fortnightly",
  MONTHLY: "Monthly",
  TWO_MONTHS: "2 months",
  QUARTERLY: "Quarterly",
  YEARLY: "Yearly",
};
/** "3 months", "1 year": how long a paid period lasts. */
export const PERIOD_LENGTH: Record<string, string> = {
  ONE_OFF: "a single purchase",
  WEEKLY: "1 week",
  FORTNIGHTLY: "2 weeks",
  MONTHLY: "1 month",
  TWO_MONTHS: "2 months",
  QUARTERLY: "3 months",
  YEARLY: "1 year",
};
/** "a month", "for 3 months": how a price for the period reads after the amount. */
const PERIOD_PER: Record<string, string> = {
  ONE_OFF: "",
  WEEKLY: "a week",
  FORTNIGHTLY: "per 2 weeks",
  MONTHLY: "a month",
  TWO_MONTHS: "for 2 months",
  QUARTERLY: "for 3 months",
  YEARLY: "a year",
};

export const periodLabel = (period: string) => PERIOD_LABELS[period] ?? period;

/** "Quarterly (3 months)"; a one-off purchase is just "One-off". */
export const periodWithLength = (period: string) =>
  period === "ONE_OFF" || !PERIOD_LENGTH[period] ? periodLabel(period) : `${periodLabel(period)} (${PERIOD_LENGTH[period]})`;

/** The plan categories (API 0.70.0), in the order they are shown. */
export const PLAN_CATEGORIES = [
  { code: "LISTINGS", label: "Listings", intro: "Charged per property, per 30-day period, on a rolling 1, 2 or 3-month registration. One listing plan at a time: it sets how many listings you can have live." },
  { code: "HOSTING", label: "Hosts, venues and developments", intro: "For short stays, venues, office lets and new developments." },
  { code: "DIRECTORY", label: "Directory profiles", intro: "A monthly profile fee; a year paid in advance is 12 months for the price of 10." },
  { code: "SEEKER", label: "Property seekers", intro: "Searching, saving listings and sending enquiries are free. These are for priority contact and early alerts." },
  { code: "CHECK", label: "Checks and verification", intro: "Ordered per person or per property. Checks give information only; they are not a legal opinion or a valuation." },
  { code: "ADDON", label: "Add-ons", intro: "Extra exposure and photography, bought per item." },
] as const;

export const categoryLabel = (code: string | undefined) => PLAN_CATEGORIES.find((item) => item.code === (code ?? "LISTINGS"))?.label ?? code ?? "";

/** A plan's category; a plan from before API 0.70.0 is a listing plan. */
export const planCategory = (plan: { category?: string }) => plan.category ?? "LISTINGS";

type Priced = { unit_label?: string | null; min_units?: number; max_units?: number | null };

/** "USD 15.00 per property a month", "USD 45.00 per person", "USD 100.00 a year". */
export function priceWords(price: { amount: string; currency_code: string; period: string }, plan: Priced = {}): string {
  const per = PERIOD_PER[price.period] ?? periodLabel(price.period).toLowerCase();
  return [formatAmount(price.amount, price.currency_code), plan.unit_label ? `per ${plan.unit_label}` : "", per].filter(Boolean).join(" ");
}

const plural = (unit: string, count: number) => (count === 1 ? unit : /y$/.test(unit) && !/[aeiou]y$/.test(unit) ? `${unit.slice(0, -1)}ies` : `${unit}s`);

/** "3 properties", "1 person": a quantity of the plan's unit. */
export const unitsText = (unit: string, count: number) => `${count} ${plural(unit, count)}`;

/** "1 to 4 properties", "15 or more properties", "1 property"; "" for a flat price or any quantity from 1. */
export function unitRange(plan: Priced): string {
  if (!plan.unit_label) return "";
  const min = plan.min_units ?? 1;
  const max = plan.max_units ?? null;
  if (max === null) return min > 1 ? `${min} or more ${plural(plan.unit_label, min)}` : "";
  return max === min ? unitsText(plan.unit_label, min) : `${min} to ${max} ${plural(plan.unit_label, max)}`;
}

/** Why a quantity cannot be asked for, or null. A flat price is always 1. */
export function quantityProblem(plan: Priced, quantity: number): string | null {
  if (!plan.unit_label) return quantity === 1 ? null : "This plan is not priced per unit.";
  const min = plan.min_units ?? 1;
  const max = plan.max_units ?? null;
  const unit = plural(plan.unit_label, 2);
  if (!Number.isInteger(quantity) || quantity < 1) return `Enter how many ${unit}, as a whole number.`;
  if (quantity < min) return `This plan is for ${unitRange(plan) || `at least ${min} ${unit}`}. Enter ${min} or more.`;
  if (max !== null && quantity > max) return `This plan is for ${unitRange(plan)}. Enter ${max} or fewer, or choose the plan for more ${unit}.`;
  return null;
}

/** The invoice total: the price times the quantity, exact ("85.50"); null when the amount is not valid. */
export function totalAmount(amount: string, quantity: number): string | null {
  const cents = toCents(amount);
  if (cents === null || !Number.isInteger(quantity) || quantity < 1) return null;
  const total = cents * quantity;
  return `${Math.floor(total / 100)}.${String(total % 100).padStart(2, "0")}`;
}

/** True when the plan's offer has a last day and it has passed (the day is UTC). */
export function offerEnded(plan: { offer_ends_on?: string | null }, now = new Date()): boolean {
  return Boolean(plan.offer_ends_on) && now.toISOString().slice(0, 10) > plan.offer_ends_on!;
}

export const SUBSCRIPTION_STATUS: Record<string, { label: string; tone: Tone }> = {
  PENDING_PAYMENT: { label: "Awaiting payment", tone: "warning" },
  ACTIVE: { label: "Active", tone: "success" },
  EXPIRED: { label: "Ended", tone: "neutral" },
  REJECTED: { label: "Rejected", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

/** The status as shown: an ACTIVE subscription that starts later is a paid renewal. */
export function subscriptionStatus(sub: { status: string; starts_at: string | null }, now = Date.now()) {
  if (sub.status === "ACTIVE" && sub.starts_at && Date.parse(sub.starts_at) > now) {
    return { label: "Paid, starts later", tone: "info" as Tone };
  }
  return SUBSCRIPTION_STATUS[sub.status] ?? { label: sub.status, tone: "neutral" as Tone };
}

export const SUBSCRIBER_KIND_LABELS: Record<string, string> = { INDIVIDUAL: "A person", ORGANISATION: "An organisation", ANY: "A person or an organisation" };

export const FEATURE_LABELS: Record<string, string> = {
  MAX_ACTIVE_LISTINGS: "Active listings",
  MAX_FEATURED_LISTINGS: "Featured listings",
  MAX_TEAM_MEMBERS: "Team members",
};

/** "USD 30.00": an amount (a decimal string) with its currency code, always two decimals. */
export function formatAmount(amount: string, currency: string, locale = "en-GB"): string {
  const value = Number(amount);
  if (!Number.isFinite(value)) return `${currency} ${amount}`.trim();
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      currencyDisplay: "code",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}`.trim();
  }
}

/** A positive amount with at most two decimals, as the API takes it ("30", "30.5", "30.50"). */
export const AMOUNT_PATTERN = /^[0-9]+(\.[0-9]{1,2})?$/;

/** The amount in cents, or null when it is not a valid amount. Exact: no floating point. */
export function toCents(amount: string): number | null {
  const text = amount.trim();
  if (!AMOUNT_PATTERN.test(text)) return null;
  const [whole, fraction = ""] = text.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/**
 * "16 Nov 2026": a date without a time. A date-only value is a calendar day
 * and never shifts. An instant (a period's start or end) is shown as its day
 * in `timeZone` — the pages pass the market zone (API 0.62.0), so the day is
 * the same for everyone; without one, the device's zone.
 */
export function formatDay(iso: string | null | undefined, timeZone?: string): string {
  if (!iso) return "";
  const dayOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const at = new Date(dayOnly ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(at.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", ...(dayOnly ? { timeZone: "UTC" } : timeZone ? { timeZone } : {}) }).format(at);
}

/** Today as YYYY-MM-DD in the viewer's time zone (for date inputs). */
export function todayIso(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * The API's field messages are fragments ("is required (…)", "must be a
 * date"). Shown under a field they read better with the field's name first.
 */
export function fieldText(label: string, message: string | undefined): string | undefined {
  if (!message) return undefined;
  return /^(is|must|cannot|can|the|a|an|at|each|one|codes)\b/i.test(message) ? `${label} ${message}.`.replace(/\.\.$/, ".") : message;
}

/** Plain words for the answers of the subscription and account routes, by error code. */
const messages: Record<string, string> = {
  PLAN_NOT_ELIGIBLE: "This plan is not offered to your approved roles.",
  NOT_ORGANISATION_OWNER: "Only the principal (owner) of the organisation can take a plan for it.",
  SUBSCRIPTION_PENDING_EXISTS: "There is already a request for this waiting for payment. Pay that invoice, or withdraw it first.",
  SUBSCRIPTION_ACTIVE_EXISTS: "This is already in force or paid for later. Renew it instead.",
  PLAN_OFFER_ENDED: "This offer has ended.",
  PLAN_NOT_AVAILABLE: "This plan is no longer offered.",
  PRICE_NOT_AVAILABLE: "This plan has no price in that currency for that period.",
  PLAN_NOT_FOUND: "We could not find that plan.",
  PLAN_RETIRED: "This plan was retired, so it cannot be changed.",
  RENEWAL_NOT_OPEN: "Renewal opens 30 days before the end of the current period (at once for a shorter period).",
  SUBSCRIPTION_NOT_FOUND: "We could not find that subscription.",
  SUBSCRIPTION_STATE_CONFLICT: "The subscription has changed since this page loaded. It has been loaded again.",
  PAYMENT_AMOUNT_TOO_LOW: "The amount received must cover the invoice amount.",
  SELF_ACTION_FORBIDDEN: "You cannot do this to your own account.",
  ADMIN_ACCOUNT_PROTECTED: "Only a Super Administrator can act on an administrator's account.",
  USER_STATE_CONFLICT: "The account has changed since this page loaded. It has been loaded again.",
  USER_NOT_FOUND: "We could not find that account.",
  INVALID_PASSWORD: "That password is not right.",
  ADMIN_ACCOUNT_CANNOT_SELF_DELETE: "An administrator account cannot be deleted here. Ask a Super Administrator.",
  REFERENCE_ITEM_EXISTS: "A row with that code already exists. If it is inactive, reactivate it instead.",
  REFERENCE_SET_NOT_EXTENSIBLE: "Rows cannot be added to this set. You can relabel, reorder or deactivate them.",
  REFERENCE_MARKET_FORBIDDEN: "You can only change the rows of your own market.",
  REFERENCE_ITEM_NOT_FOUND: "That row could not be found. The list has been loaded again.",
  RATE_LIMITED: "That was a lot of changes at once. Please wait a minute and try again.",
};

/** The message to show for a failed action. SOLE_OWNER keeps the API's message: it names the organisations. */
export function actionMessage(failure: { code: string; message: string }): string {
  return messages[failure.code] ?? failure.message;
}
