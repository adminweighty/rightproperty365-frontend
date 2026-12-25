/*
 * The languages the platform answers in (BR-020, `GET /v1/i18n/languages`).
 * Pure: no imports, so `npm test` runs it.
 *
 * The page's `lang` is the API's default language. A language switch is
 * shown only when the API lists more than one; the choice is kept in a
 * cookie and sent to the API as Accept-Language.
 */

export type Language = { code: string; name: string; native_name: string };
export type LanguagesAnswer = { default: string; languages: Language[] };

/** What the site is written in, and the fallback whenever the API cannot say. */
export const SITE_LANGUAGE = "en";

/** The cookie that keeps the visitor's language. */
export const LANGUAGE_COOKIE = "rp_lang";

/** A language tag we are willing to put in `lang` and in a header: "en", "sn", "pt-BR". */
const TAG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;

export const isLanguageTag = (value: unknown): value is string => typeof value === "string" && TAG.test(value);

/** The languages of the answer that are usable, without repeats. */
export function listedLanguages(answer: LanguagesAnswer | null | undefined): Language[] {
  const seen = new Set<string>();
  const out: Language[] = [];
  for (const language of answer?.languages ?? []) {
    if (!language || !isLanguageTag(language.code) || seen.has(language.code)) continue;
    seen.add(language.code);
    out.push(language);
  }
  return out;
}

/** The `lang` of the page: the API's default when it is one of its languages, else English. */
export function pageLanguage(answer: LanguagesAnswer | null | undefined): string {
  const fallback = SITE_LANGUAGE;
  if (!answer || !isLanguageTag(answer.default)) return fallback;
  return listedLanguages(answer).some((language) => language.code === answer.default) ? answer.default : fallback;
}

/** The languages to offer in a switch: none unless there are at least two. */
export function switchLanguages(answer: LanguagesAnswer | null | undefined): Language[] {
  const languages = listedLanguages(answer);
  return languages.length > 1 ? languages : [];
}

/** The visitor's kept language from `document.cookie`, when it is one the API lists; else null. */
export function chosenLanguage(cookies: string, languages: readonly Language[]): string | null {
  for (const part of cookies.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key !== LANGUAGE_COOKIE) continue;
    const value = rest.join("=");
    return languages.some((language) => language.code === value) ? value : null;
  }
  return null;
}

/** The kept language as a header value, or null: read without knowing the list, so only its shape is checked. */
export function languageHeader(cookies: string): string | null {
  for (const part of cookies.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === LANGUAGE_COOKIE) return isLanguageTag(rest.join("=")) ? rest.join("=") : null;
  }
  return null;
}

/** The cookie that keeps the choice for a year. */
export function languageCookie(code: string, secure: boolean): string {
  return `${LANGUAGE_COOKIE}=${code}; Path=/; Max-Age=31536000; SameSite=Lax${secure ? "; Secure" : ""}`;
}

/** "Shona (ChiShona)", or just the name when both are the same. */
export function languageLabel(language: Language): string {
  return language.native_name && language.native_name !== language.name ? `${language.native_name} (${language.name})` : language.name;
}
