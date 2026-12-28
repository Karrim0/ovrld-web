"use client";

import { useLanguage } from "@/contexts/language-context";

interface LocalizedTextProps {
  children?: string;
  ar?: string;
  en?: string;
}

export function LocalizedText({ children, ar, en }: LocalizedTextProps) {
  const { language } = useLanguage();
  if (language === "ar") {
    return <>{ar ?? children ?? en ?? ""}</>;
  }
  return <>{en ?? children ?? ar ?? ""}</>;
}
