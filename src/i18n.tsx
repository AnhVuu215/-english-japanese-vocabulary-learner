import { createContext, useContext, useMemo, type ReactNode } from "react";
import { translate, type Language, type TranslateParams } from "./translations";

const LanguageContext = createContext<Language>("vi");

export function LanguageProvider({ lang, children }: { lang: string | undefined; children: ReactNode }) {
  return <LanguageContext.Provider value={lang === "en" ? "en" : "vi"}>{children}</LanguageContext.Provider>;
}

/** t(key, params), the current language, and the matching Intl locale for dates/numbers. */
export function useI18n() {
  const lang = useContext(LanguageContext);
  return useMemo(() => ({
    lang,
    locale: lang === "en" ? "en-US" : "vi-VN",
    t: (key: string, params?: TranslateParams) => translate(lang, key, params),
  }), [lang]);
}
