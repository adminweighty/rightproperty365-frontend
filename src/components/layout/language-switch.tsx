import { LanguagePicker } from "@/components/layout/language-picker";
import { getLanguages } from "@/lib/api/server/languages";
import { load } from "@/lib/api/server/load";
import { pageLanguage, switchLanguages } from "@/lib/languages";

/**
 * The language switch (BR-020): shown only when the API lists more than one
 * language. With one language, or when the list cannot be read, there is
 * nothing to choose and nothing is drawn. Must sit inside `ApiBoundary`.
 */
export async function LanguageSwitch() {
  const loaded = await load(getLanguages);
  if (!loaded.ok) return null;
  const languages = switchLanguages(loaded.data);
  if (languages.length === 0) return null;
  return <LanguagePicker languages={languages} fallback={pageLanguage(loaded.data)} />;
}
