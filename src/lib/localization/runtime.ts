import { LANGUAGE_COOKIE_KEY, STORAGE_KEYS, readCompatibleStorage } from "@/config/storage";

export type AppLanguage = "ar" | "en";

export const LANGUAGE_STORAGE_KEY = STORAGE_KEYS.language;

export function pickLocalized(arText: string, enText: string, language: AppLanguage): string {
  return language === "ar" ? arText : enText;
}

export function readStoredLanguage(): AppLanguage {
  if (typeof window === "undefined") return "ar";
  const stored = readCompatibleStorage(LANGUAGE_STORAGE_KEY, STORAGE_KEYS.legacyLanguage);
  return stored === "en" ? "en" : "ar";
}

export function applyDocumentLanguage(language: AppLanguage): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.lang = language === "ar" ? "ar-EG" : "en";
  root.dir = language === "ar" ? "rtl" : "ltr";
  root.dataset.gcLanguage = language;
  document.cookie = `${LANGUAGE_COOKIE_KEY}=${language}; path=/; max-age=31536000; samesite=lax`;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // Ignore storage quota or private browsing errors.
  }
}
