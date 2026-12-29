"use client";

import Link from "next/link";
import { useLanguage } from "@/contexts/language-context";
import { cn } from "@/lib/utils/cn";

export function ProgressTabs({ active }: { active: "training" | "nutrition" | "body" }) {
  const { t } = useLanguage();
  return (
    <nav className="gc-segmented grid grid-cols-3" aria-label={t("نوع التقدم", "Progress view")}>
      <Link href="/progress" aria-current={active === "training" ? "page" : undefined} className={cn("gc-segmented-item", active === "training" && "gc-segmented-item-active")}>{t("التمرين", "Training")}</Link>
      <Link href="/progress/gain/nutrition" aria-current={active === "nutrition" ? "page" : undefined} className={cn("gc-segmented-item", active === "nutrition" && "gc-segmented-item-active")}>{t("الأكل", "Food")}</Link>
      <Link href="/progress/body" aria-current={active === "body" ? "page" : undefined} className={cn("gc-segmented-item", active === "body" && "gc-segmented-item-active")}>{t("الجسم", "Body")}</Link>
    </nav>
  );
}
