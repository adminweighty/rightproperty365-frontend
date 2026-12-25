import { cacheLife, cacheTag } from "next/cache";
import type { LanguagesAnswer } from "@/lib/languages";
import { apiGet } from "./client";

/** The languages the API answers in and its default (BR-020). The list changes with a release, so it is kept for hours. */
export async function getLanguages(): Promise<LanguagesAnswer> {
  "use cache";
  cacheLife("hours");
  cacheTag("languages");
  const { data } = await apiGet<LanguagesAnswer>("/v1/i18n/languages");
  return data;
}
