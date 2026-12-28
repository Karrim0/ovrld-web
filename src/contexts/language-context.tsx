"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  applyDocumentLanguage,
  readStoredLanguage,
  type AppLanguage,
} from "@/lib/localization/runtime";

interface LanguageContextValue {
  language: AppLanguage;
  ar: boolean;
  direction: "rtl" | "ltr";
  setLanguage: (language: AppLanguage) => void;
  toggleLanguage: () => void;
  t: (arText: string, enText: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({
  children,
  initialLanguage = "ar",
}: {
  children: ReactNode;
  initialLanguage?: AppLanguage;
}) {
  const router = useRouter();
  const [language, setLanguageState] = useState<AppLanguage>(initialLanguage);

  useEffect(() => {
    const stored = readStoredLanguage();
    if (stored !== initialLanguage) {
      applyDocumentLanguage(stored);
      queueMicrotask(() => {
        setLanguageState(stored);
        router.refresh();
      });
      return;
    }
    applyDocumentLanguage(initialLanguage);
    // Only reconcile cookie/storage once on initial mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLanguage = useCallback((nextLanguage: AppLanguage) => {
    applyDocumentLanguage(nextLanguage);
    setLanguageState(nextLanguage);
    router.refresh();
  }, [router]);

  const toggleLanguage = useCallback(() => {
    setLanguage(language === "ar" ? "en" : "ar");
  }, [language, setLanguage]);

  const t = useCallback(
    (arText: string, enText: string) => (language === "ar" ? arText : enText),
    [language],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      ar: language === "ar",
      direction: language === "ar" ? "rtl" : "ltr",
      setLanguage,
      toggleLanguage,
      t,
    }),
    [language, setLanguage, toggleLanguage, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider.");
  return context;
}
