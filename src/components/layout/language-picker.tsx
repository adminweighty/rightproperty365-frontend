"use client";

import { useEffect, useSyncExternalStore } from "react";
import { chosenLanguage, languageCookie, languageLabel, type Language } from "@/lib/languages";

const subscribe = () => () => undefined;

/**
 * The select of the language switch. The choice is kept in a cookie, sent to
 * the API as Accept-Language (src/lib/api/http.ts), and the page is loaded
 * again so that everything the API words is in the chosen language.
 */
export function LanguagePicker({ languages, fallback }: { languages: Language[]; fallback: string }) {
  const chosen = useSyncExternalStore(
    subscribe,
    () => chosenLanguage(document.cookie, languages) ?? fallback,
    () => fallback,
  );

  // The document says which language it is in once the visitor chose one.
  useEffect(() => {
    document.documentElement.lang = chosen;
  }, [chosen]);

  return (
    <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
      <span>Language</span>
      <select
        value={chosen}
        onChange={(event) => {
          document.cookie = languageCookie(event.target.value, window.location.protocol === "https:");
          window.location.reload();
        }}
        className="min-h-11 rounded-md border border-line bg-surface px-3 text-ink"
      >
        {languages.map((language) => (
          <option key={language.code} value={language.code} lang={language.code}>
            {languageLabel(language)}
          </option>
        ))}
      </select>
    </label>
  );
}
