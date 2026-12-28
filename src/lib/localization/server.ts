import "server-only";

import { cookies } from "next/headers";
import { LANGUAGE_COOKIE_KEY, LEGACY_LANGUAGE_COOKIE_KEY } from "@/config/storage";
import type { AppLanguage } from "./runtime";

export async function getServerLanguage(): Promise<AppLanguage> {
  const cookieStore = await cookies();
  const value =
    cookieStore.get(LANGUAGE_COOKIE_KEY)?.value ??
    cookieStore.get(LEGACY_LANGUAGE_COOKIE_KEY)?.value;
  return value === "en" ? "en" : "ar";
}

export async function getServerI18n() {
  const language = await getServerLanguage();
  const ar = language === "ar";
  return {
    language,
    ar,
    t: (arText: string, enText: string) => (ar ? arText : enText),
  };
}
