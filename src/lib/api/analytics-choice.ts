import type { AnalyticsChoice } from "@/lib/analytics-choice";
import { apiFetch } from "@/lib/api/http";

/** The person's own analytics choice as the API stores it (API 0.80.0). */
export type AnalyticsChoiceSetting = { choice: AnalyticsChoice | null; updated_at: string | null };

/** Stores the choice on the signed-in account. 400 `fields.choice`, 401, 429. */
export const saveAnalyticsChoice = (choice: AnalyticsChoice) =>
  apiFetch<AnalyticsChoiceSetting>("/v1/me/analytics-choice", { method: "PUT", body: { choice }, cache: "no-store" });
