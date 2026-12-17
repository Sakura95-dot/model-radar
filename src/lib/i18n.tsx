"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { dictionaries, htmlLang, isLang, STORAGE_KEY, type Dictionary, type Lang } from "./copy";

type LanguageValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Dictionary;
};

const LanguageContext = createContext<LanguageValue | null>(null);

export function LanguageProvider({ initialLang, children }: { initialLang: Lang; children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeLang(next);
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isLang(saved) && saved !== lang) {
      setLang(saved);
      return;
    }
    document.documentElement.lang = htmlLang(lang);
    document.title = dictionaries[lang].meta.title;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", dictionaries[lang].meta.description);
  }, [lang, setLang]);

  const value = useMemo<LanguageValue>(() => ({ lang, setLang, t: dictionaries[lang] }), [lang, setLang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n(): LanguageValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("LanguageProvider missing");
  return value;
}

function writeLang(lang: Lang): void {
  window.localStorage.setItem(STORAGE_KEY, lang);
  document.cookie = `${STORAGE_KEY}=${lang}; path=/; max-age=31536000; samesite=lax`;
}
