"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import type { Lang } from "@/content";
import { useContent } from "./ContentProvider";

type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ka");
  const { copy: { site } } = useContent();
  const pathname = usePathname();

  useEffect(() => {
    const saved = localStorage.getItem("vertigo-lang");
    if (saved === "ka" || saved === "en") {
      setLangState(saved);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    if (pathname !== "/admin" && !pathname.startsWith("/admin/")) document.title = site.title[lang];
  }, [lang, pathname, site.title]);

  const value = useMemo(
    () => ({
      lang,
      setLang: (next: Lang) => {
        localStorage.setItem("vertigo-lang", next);
        setLangState(next);
      }
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}
