"use client";

import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { useLanguage } from "@/contexts/language-context";

export interface BackButtonProps {
  fallbackHref?: string;
}

export function BackButton({ fallbackHref }: BackButtonProps) {
  const router = useRouter();
  const { t } = useLanguage();

  return (
    <button
      type="button"
      aria-label={t("ارجع", "Back")}
      onClick={() => (fallbackHref ? router.push(fallbackHref) : router.back())}
      className="gc-icon-button"
    >
      <ChevronRight className="h-5 w-5 ltr:rotate-180" aria-hidden />
    </button>
  );
}
